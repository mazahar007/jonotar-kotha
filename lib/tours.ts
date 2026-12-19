import { getSupabase } from './supabase';
import { getListing, hasContact } from './listings';
import { names } from './agro';

/** ট্যুর সেবা — members rate a listed agency (table tour_ratings, schema-v39). */
export class TourError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export interface TourRatingInfo {
  avg: number | null;
  count: number;
  /** index 0 = 1★ … index 4 = 5★ */
  dist: number[];
  recent: { stars: number; comment: string; created_at: string; rater: string | null }[];
  mine: { stars: number; comment: string } | null;
}

type Row = { id: number; listing_id: number; rater_id: number; stars: number; comment: string; created_at: string };
const g = globalThis as unknown as { __jkTour?: { rows: Row[]; seq: number } };
const demo = () => (g.__jkTour ??= { rows: [], seq: 0 });

export function tourStatsDemo(id: number): { avg: number | null; count: number } {
  const rs = demo().rows.filter((r) => r.listing_id === id);
  return { avg: rs.length ? Math.round((rs.reduce((s, r) => s + r.stars, 0) / rs.length) * 10) / 10 : null, count: rs.length };
}

export async function tourRatingInfo(listingId: number, viewer: number | null): Promise<TourRatingInfo> {
  const sb = getSupabase();
  const dist = [0, 0, 0, 0, 0];
  let avg: number | null = null;
  let count = 0;
  let recent: Row[];
  let mine: Row | null = null;
  if (!sb) {
    const all = demo().rows.filter((r) => r.listing_id === listingId).sort((a, b) => b.id - a.id);
    for (const r of all) dist[r.stars - 1]++;
    ({ avg, count } = tourStatsDemo(listingId));
    recent = all.slice(0, 5);
    mine = viewer ? all.find((r) => r.rater_id === viewer) ?? null : null;
  } else {
    // aggregates in SQL (exact at any size) + the 5 newest rows + my own row
    const [d, r, m] = await Promise.all([
      sb.rpc('tour_rating_dist', { p_listing: listingId }),
      sb.from('tour_ratings').select('id,listing_id,rater_id,stars,comment,created_at').eq('listing_id', listingId).order('id', { ascending: false }).limit(5),
      viewer ? sb.from('tour_ratings').select('id,listing_id,rater_id,stars,comment,created_at').eq('listing_id', listingId).eq('rater_id', viewer).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    let sum = 0;
    for (const x of (d.data ?? []) as { stars: number; n: number }[]) {
      if (x.stars >= 1 && x.stars <= 5) {
        dist[x.stars - 1] = x.n;
        sum += x.stars * x.n;
        count += x.n;
      }
    }
    avg = count ? Math.round((sum / count) * 10) / 10 : null;
    recent = (r.data ?? []) as Row[];
    mine = (m.data as Row | null) ?? null;
  }
  const nm = await names(recent.map((x) => x.rater_id));
  return {
    avg,
    count,
    dist,
    recent: recent.map((x) => ({ stars: x.stars, comment: x.comment, created_at: x.created_at, rater: nm.get(x.rater_id) ?? null })),
    mine: mine ? { stars: mine.stars, comment: mine.comment } : null,
  };
}

export async function rateTour(listingId: number, raterId: number, starsRaw: unknown, commentRaw: unknown): Promise<void> {
  const stars = Math.round(Number(starsRaw));
  if (!(stars >= 1 && stars <= 5)) throw new TourError('১ থেকে ৫ তারা দিন');
  const comment = typeof commentRaw === 'string' ? commentRaw.trim().slice(0, 300) : '';
  if (comment && hasContact(comment)) throw new TourError('মন্তব্যে ফোন নম্বর বা ইমেইল লিখবেন না');
  const l = await getListing(listingId);
  if (!l || l.kind !== 'tour' || l.status !== 'approved') throw new TourError('পাওয়া যায়নি', 404);
  const sb = getSupabase();
  if (!sb) {
    const d = demo();
    const old = d.rows.find((r) => r.listing_id === listingId && r.rater_id === raterId);
    if (old) Object.assign(old, { stars, comment });
    else d.rows.push({ id: ++d.seq, listing_id: listingId, rater_id: raterId, stars, comment, created_at: new Date().toISOString() });
    return;
  }
  const { error } = await sb.from('tour_ratings').upsert({ listing_id: listingId, rater_id: raterId, stars, comment }, { onConflict: 'listing_id,rater_id' });
  if (error) throw new TourError('রেটিং দেওয়া যায়নি', 500);
}
