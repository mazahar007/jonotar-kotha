import { getSupabase } from './supabase';
import { getDistricts } from './store';
import { demoDb } from './members-fallback';
import { bnNum } from './time';
import type { BazarData, Market, MarketItem, PriceReport, PriceSummary } from './bazar-types';

/**
 * আজকের বাজারদর (schema-v26-bazar.sql).
 *
 * Members (and the admin) report what they paid. "Today's price" is the
 * median of the last 24 hours after dropping wild outliers, so one wrong or
 * mischievous entry can't move it. Without a database a few clearly-marked
 * নমুনা prices are shown; on a database without the tables, the response
 * says `needs_sql` and nothing is made up.
 */

export class BazarError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}
const NEED_SQL = new BazarError('বাজারদরের টেবিল নেই — Supabase SQL Editor-এ supabase/schema-v26-bazar.sql চালান', 503);
const missingTable = (e: { code?: string } | null) => !!e && (e.code === '42P01' || e.code === 'PGRST205');

const H = 3600_000;
const DAY = 24 * H;
/** A member's repeat report for the same item+market within this window replaces the earlier one. */
const REPLACE_WINDOW = 3 * H;
const KEEP_DAYS = 30;

/* ---------- demo (no database only) ---------- */

const g = globalThis as unknown as {
  __jkBazar?: { items: MarketItem[]; markets: Market[]; prices: PriceReport[]; seq: number };
};
function demo() {
  if (!g.__jkBazar) {
    const items: MarketItem[] = [
      ['মোটা চাল', 'কেজি', 'চাল-ডাল-আটা', 52], ['সরু চাল (মিনিকেট)', 'কেজি', 'চাল-ডাল-আটা', 72], ['মসুর ডাল (মোটা)', 'কেজি', 'চাল-ডাল-আটা', 110],
      ['সয়াবিন তেল (বোতল)', 'লিটার', 'তেল-চিনি-লবণ', 175], ['চিনি', 'কেজি', 'তেল-চিনি-লবণ', 125], ['পেঁয়াজ (দেশি)', 'কেজি', 'সবজি', 80],
      ['আলু', 'কেজি', 'সবজি', 30], ['কাঁচা মরিচ', 'কেজি', 'সবজি', 120], ['ডিম (ফার্ম)', 'হালি', 'ডিম-দুধ', 48],
      ['ব্রয়লার মুরগি', 'কেজি', 'মাছ-মাংস', 190], ['রুই মাছ', 'কেজি', 'মাছ-মাংস', 320],
    ].map(([name, unit, category], i) => ({ id: i + 1, name: String(name), unit: String(unit), category: String(category), sort_order: i, is_active: true }));
    const base = [52, 72, 110, 175, 125, 80, 30, 120, 48, 190, 320];
    const markets: Market[] = [
      { id: 1, name: 'নমুনা বাজার ১', district_id: null, sort_order: 1 },
      { id: 2, name: 'নমুনা বাজার ২', district_id: null, sort_order: 2 },
    ];
    const prices: PriceReport[] = [];
    let seq = 1;
    const now = Date.now();
    items.forEach((it, i) => {
      for (const m of markets) {
        // yesterday a little cheaper/dearer, today 2–3 reports
        const y = Math.round(base[i] * (i % 3 === 0 ? 0.95 : i % 3 === 1 ? 1.04 : 1));
        prices.push({ id: seq++, item_id: it.id, market_id: m.id, price: y, member_id: null, by_admin: false, created_at: new Date(now - 30 * H).toISOString() });
        for (let k = 0; k < 2 + (i % 2); k++) {
          const p = Math.round(base[i] * (1 + (m.id - 1.5) * 0.04 + (k - 1) * 0.02));
          prices.push({ id: seq++, item_id: it.id, market_id: m.id, price: p, member_id: null, by_admin: false, created_at: new Date(now - (2 + k * 3) * H).toISOString() });
        }
      }
    });
    g.__jkBazar = { items, markets, prices, seq };
  }
  return g.__jkBazar;
}

/* ---------- maths ---------- */

function median(xs: number[]): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Median after dropping values far from the first median (a typo like 1200 for 120). */
function robust(xs: number[]): { mid: number | null; kept: number[] } {
  const m0 = median(xs);
  if (m0 == null) return { mid: null, kept: [] };
  const kept = xs.length >= 3 ? xs.filter((x) => x <= m0 * 2.5 && x >= m0 * 0.4) : xs;
  const mid = median(kept);
  return { mid: mid == null ? null : Math.round(mid), kept };
}

function summarize(itemId: number, marketId: number | null, rows: PriceReport[], now: number): PriceSummary {
  const today = rows.filter((r) => now - +new Date(r.created_at) < DAY);
  const yest = rows.filter((r) => {
    const age = now - +new Date(r.created_at);
    return age >= DAY && age < 2 * DAY;
  });
  const t = robust(today.map((r) => Number(r.price)));
  const y = robust(yest.map((r) => Number(r.price)));
  const latest = rows.reduce<string | null>((a, r) => (!a || r.created_at > a ? r.created_at : a), null);
  // Nothing today → the newest day that has reports (within the 7 days loaded).
  let lastKnown: number | null = null;
  let lastKnownAt: string | null = null;
  if (t.mid == null && rows.length > 0 && latest) {
    const dayRows = rows.filter((r) => +new Date(latest) - +new Date(r.created_at) < DAY);
    lastKnown = robust(dayRows.map((r) => Number(r.price))).mid;
    lastKnownAt = latest;
  }
  return {
    item_id: itemId,
    market_id: marketId,
    today: t.mid,
    yesterday: y.mid,
    min: t.kept.length ? Math.min(...t.kept) : null,
    max: t.kept.length ? Math.max(...t.kept) : null,
    count: today.length,
    last_at: latest,
    last_known: lastKnown,
    last_known_at: lastKnownAt,
  };
}

/* ---------- read ---------- */

async function withDistricts(markets: Market[]): Promise<Market[]> {
  const ds = await getDistricts().catch(() => []);
  const m = new Map(ds.map((d) => [d.id, d.name_bn]));
  return markets.map((x) => ({ ...x, district_name: x.district_id ? (m.get(x.district_id) ?? null) : null }));
}

function build(items: MarketItem[], markets: Market[], prices: PriceReport[]): Omit<BazarData, 'markets'> {
  const now = Date.now();
  const summaries: PriceSummary[] = [];
  for (const it of items) {
    const mine = prices.filter((p) => p.item_id === it.id);
    summaries.push(summarize(it.id, null, mine, now));
    for (const m of markets) {
      const here = mine.filter((p) => p.market_id === m.id);
      if (here.length) summaries.push(summarize(it.id, m.id, here, now));
    }
  }
  return { items, summaries };
}

export async function getBazarData(): Promise<BazarData> {
  const sb = getSupabase();
  if (!sb) {
    const db = demo();
    return { ...build(db.items, db.markets, db.prices), markets: await withDistricts(db.markets), is_demo: true };
  }
  const since = new Date(Date.now() - 7 * DAY).toISOString();
  const [i, m, p] = await Promise.all([
    sb.from('market_items').select('*').eq('is_active', true).order('sort_order').order('id'),
    sb.from('markets').select('*').order('sort_order').order('id'),
    sb.from('market_prices').select('id,item_id,market_id,price,created_at').gte('created_at', since).limit(20000),
  ]);
  if (missingTable(i.error) || missingTable(m.error) || missingTable(p.error)) {
    return { items: [], markets: [], summaries: [], needs_sql: true };
  }
  const items = (i.data ?? []) as MarketItem[];
  const markets = (m.data ?? []) as Market[];
  return { ...build(items, markets, (p.data ?? []) as PriceReport[]), markets: await withDistricts(markets) };
}

/* ---------- report a price ---------- */

export async function submitPrice(input: {
  item_id: unknown;
  market_id: unknown;
  price: unknown;
  member_id: number | null;
  by_admin: boolean;
}): Promise<void> {
  const itemId = Number(input.item_id);
  const marketId = Number(input.market_id);
  const price = Math.round(Number(input.price) * 100) / 100;
  if (!Number.isInteger(itemId) || itemId <= 0) throw new BazarError('পণ্য বেছে নিন');
  if (!Number.isInteger(marketId) || marketId <= 0) throw new BazarError('বাজার বেছে নিন');
  if (!Number.isFinite(price) || price <= 0 || price > 100000) throw new BazarError('সঠিক দাম দিন');

  const data = await getBazarData();
  if (data.needs_sql) throw NEED_SQL;
  if (!data.items.some((x) => x.id === itemId)) throw new BazarError('পণ্যটি পাওয়া যায়নি', 404);
  if (!data.markets.some((x) => x.id === marketId)) throw new BazarError('বাজারটি পাওয়া যায়নি', 404);

  // Guard against typos (1200 instead of 120): compare with the current price.
  if (!input.by_admin) {
    const s = data.summaries.find((x) => x.item_id === itemId && x.market_id === null);
    const ref = s?.today ?? s?.last_known ?? null;
    if (ref && (price > ref * 3 || price < ref / 3)) {
      throw new BazarError(`দামটা অস্বাভাবিক মনে হচ্ছে (এখনকার দাম প্রায় ${bnNum(ref)} টাকা) — একবার মিলিয়ে দেখুন`);
    }
  }

  const sb = getSupabase();
  const now = new Date();
  const since = new Date(now.getTime() - REPLACE_WINDOW).toISOString();
  if (!sb) {
    const db = demo();
    const prev = input.member_id
      ? db.prices.find((r) => r.member_id === input.member_id && r.item_id === itemId && r.market_id === marketId && r.created_at >= since)
      : undefined;
    if (prev) Object.assign(prev, { price, created_at: now.toISOString() });
    else db.prices.push({ id: ++db.seq, item_id: itemId, market_id: marketId, price, member_id: input.member_id, by_admin: input.by_admin, created_at: now.toISOString() });
    return;
  }
  if (input.member_id) {
    const { data: prev } = await sb
      .from('market_prices')
      .select('id')
      .eq('member_id', input.member_id)
      .eq('item_id', itemId)
      .eq('market_id', marketId)
      .gte('created_at', since)
      .limit(1)
      .maybeSingle();
    if (prev) {
      const { error } = await sb.from('market_prices').update({ price, created_at: now.toISOString() }).eq('id', prev.id);
      if (error) throw new BazarError('সংরক্ষণ করা যায়নি', 500);
      return;
    }
  }
  const { error } = await sb
    .from('market_prices')
    .insert({ item_id: itemId, market_id: marketId, price, member_id: input.member_id, by_admin: input.by_admin });
  if (missingTable(error)) throw NEED_SQL;
  if (error) throw new BazarError('সংরক্ষণ করা যায়নি', 500);
  // Old reports are not needed for "today" or the trend.
  void sb.from('market_prices').delete().lt('created_at', new Date(now.getTime() - KEEP_DAYS * DAY).toISOString());
}

/* ---------- admin ---------- */

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : undefined);
const num = (v: unknown) => (v === null || v === '' || v === undefined ? null : Number.isFinite(Number(v)) ? Math.round(Number(v)) : null);

export async function adminSaveItem(id: number | null, b: Record<string, unknown>) {
  const row: Record<string, unknown> = {};
  const name = str(b.name, 80);
  if (name !== undefined) row.name = name;
  const unit = str(b.unit, 20);
  if (unit !== undefined) row.unit = unit || 'কেজি';
  const category = str(b.category, 40);
  if (category !== undefined) row.category = category || 'অন্যান্য';
  if (b.sort_order !== undefined && num(b.sort_order) != null) row.sort_order = num(b.sort_order);
  if (typeof b.is_active === 'boolean') row.is_active = b.is_active;
  if (id == null && !row.name) throw new BazarError('পণ্যের নাম দিন');
  if (row.name === '') throw new BazarError('নাম খালি রাখা যাবে না');
  return save('market_items', id, row, () => demo().items as unknown as Record<string, unknown>[]);
}

export async function adminSaveMarket(id: number | null, b: Record<string, unknown>) {
  const row: Record<string, unknown> = {};
  const name = str(b.name, 100);
  if (name !== undefined) row.name = name;
  if ('district_id' in b) row.district_id = num(b.district_id);
  if (b.sort_order !== undefined && num(b.sort_order) != null) row.sort_order = num(b.sort_order);
  if (id == null && !row.name) throw new BazarError('বাজারের নাম দিন');
  if (row.name === '') throw new BazarError('নাম খালি রাখা যাবে না');
  return save('markets', id, row, () => demo().markets as unknown as Record<string, unknown>[]);
}

async function save(table: string, id: number | null, row: Record<string, unknown>, demoList: () => Record<string, unknown>[]) {
  const sb = getSupabase();
  if (!sb) {
    const list = demoList();
    if (id == null) {
      const db = demo();
      const created = { sort_order: 100, is_active: true, district_id: null, unit: 'কেজি', category: 'অন্যান্য', ...row, id: ++db.seq };
      list.push(created);
      return created;
    }
    const cur = list.find((x) => x.id === id);
    if (!cur) throw new BazarError('পাওয়া যায়নি', 404);
    Object.assign(cur, row);
    return cur;
  }
  const q = id == null ? sb.from(table).insert(row) : sb.from(table).update(row).eq('id', id);
  const { data, error } = await q.select().single();
  if (missingTable(error)) throw NEED_SQL;
  if (error?.code === '23505') throw new BazarError('এই নামে আগেই আছে');
  if (error || !data) throw new BazarError('সংরক্ষণ করা যায়নি', 500);
  return data;
}

export async function adminDelete(kind: 'item' | 'market' | 'price', id: number): Promise<void> {
  const table = kind === 'item' ? 'market_items' : kind === 'market' ? 'markets' : 'market_prices';
  const sb = getSupabase();
  if (!sb) {
    const db = demo();
    if (kind === 'item') {
      db.items = db.items.filter((x) => x.id !== id);
      db.prices = db.prices.filter((p) => p.item_id !== id);
    } else if (kind === 'market') {
      db.markets = db.markets.filter((x) => x.id !== id);
      db.prices = db.prices.filter((p) => p.market_id !== id);
    } else db.prices = db.prices.filter((p) => p.id !== id);
    return;
  }
  const { error } = await sb.from(table).delete().eq('id', id);
  if (missingTable(error)) throw NEED_SQL;
  if (error) throw new BazarError('মোছা যায়নি', 500);
}

/** Admin: every item (incl. hidden), markets, and the last 7 days of reports with who sent them. */
export async function adminBazarData() {
  const sb = getSupabase();
  let items: MarketItem[];
  let markets: Market[];
  let reports: PriceReport[];
  if (!sb) {
    const db = demo();
    items = db.items;
    markets = db.markets;
    reports = [...db.prices].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 300);
  } else {
    const since = new Date(Date.now() - 7 * DAY).toISOString();
    const [i, m, p] = await Promise.all([
      sb.from('market_items').select('*').order('sort_order').order('id'),
      sb.from('markets').select('*').order('sort_order').order('id'),
      sb.from('market_prices').select('*').gte('created_at', since).order('created_at', { ascending: false }).limit(300),
    ]);
    if (missingTable(i.error) || missingTable(m.error) || missingTable(p.error)) return { items: [], markets: [], reports: [], needs_sql: true };
    items = (i.data ?? []) as MarketItem[];
    markets = (m.data ?? []) as Market[];
    reports = (p.data ?? []) as PriceReport[];
  }
  const memberNames = new Map<number, string>();
  const ids = [...new Set(reports.map((r) => r.member_id).filter((x): x is number => !!x))];
  if (ids.length) {
    if (sb) {
      const { data } = await sb.from('members').select('id,name').in('id', ids);
      for (const r of (data ?? []) as { id: number; name: string }[]) memberNames.set(r.id, r.name);
    } else for (const r of demoDb().members) if (ids.includes(r.id)) memberNames.set(r.id, r.name);
  }
  const iName = new Map(items.map((x) => [x.id, x.name]));
  const mName = new Map(markets.map((x) => [x.id, x.name]));
  return {
    items,
    markets: await withDistricts(markets),
    reports: reports.map((r) => ({
      ...r,
      price: Number(r.price),
      item_name: iName.get(r.item_id) ?? '?',
      market_name: mName.get(r.market_id) ?? '?',
      member_name: r.member_id ? (memberNames.get(r.member_id) ?? null) : null,
    })),
  };
}
