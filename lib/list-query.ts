/**
 * Query-string rules shared by the big published lists (টেস্টের খরচ, ফার্মেসি): they keep the CDN cache useful
 * (the same search always becomes the same normalised URL value) and stop crawlers from paging through everything.
 */
/** a search shorter than this is ignored — one or two letters match half the list and cost the most */
export const MIN_QUERY = 3;
/** nobody reads past ~১২৫ pages; narrow with a filter instead */
export const MAX_OFFSET = 2000;

/** trim, collapse spaces, lower-case; under MIN_QUERY characters → '' (no search) */
export function cleanQuery(raw: string | null | undefined): string {
  const q = (raw ?? '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 80);
  return q.length >= MIN_QUERY ? q : '';
}

/** 0 … MAX_OFFSET */
export function cleanOffset(v: string | null | undefined): number {
  const n = v && /^\d+$/.test(v) ? Number(v) : 0;
  return Math.min(n, MAX_OFFSET);
}
