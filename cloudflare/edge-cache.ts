/**
 * Shared cache in front of the site, kept in the Cloudflare data centre that answers the visitor.
 *
 * Vercel's CDN kept answers marked `public, s-maxage=…` (okCached in lib/api.ts) for everyone.
 * Cloudflare does not do that for a Worker by itself, so without this every visitor would cost
 * a database query. Two kinds of answers are kept:
 *
 * 1. Answers the site itself marked public with s-maxage. Nothing else under /api is ever kept.
 * 2. The pages in SAME_FOR_ALL, for PAGE_SECONDS, and only for visitors who are not logged in.
 *    These pages are made on the server without looking at who is asking.
 */

const SAME_FOR_ALL = ['/', '/reports', '/roads', '/map', '/health', '/blood', '/social', '/broadcasts'];
const PAGE_SECONDS = 30;
const PAGE_STALE = 60;
/** An old copy is shown at most this long while a new one is made … */
const MAX_STALE = 3600;
/** … and kept this long for when the source is down. */
const KEEP = 86_400;
const AT = 'x-jk-at';
const TTL = 'x-jk-ttl';
const CC = 'x-jk-cc';
/** Link tracking that Facebook and others add: same page, so the same copy. */
const TRACKING = /^(fbclid|gclid|mibextid|utm_\w+)$/;

interface Ctx {
  waitUntil(p: Promise<unknown>): void;
}

const isPage = (path: string) => SAME_FOR_ALL.includes(path);

/** The name an answer is kept under, or null when this request must go straight to the site. */
function keyFor(req: Request, url: URL): string | null {
  if (req.method !== 'GET' || req.headers.has('authorization') || req.headers.has('range')) return null;
  if (isPage(url.pathname)) {
    // in-page navigation asks for the same address in another format
    if (req.headers.has('rsc') || req.headers.has('next-router-prefetch') || url.searchParams.has('_rsc')) return null;
    if (/(^|;\s*)jk_(session|member)=/.test(req.headers.get('cookie') ?? '')) return null;
  } else if (!url.pathname.startsWith('/api/') && !url.pathname.endsWith('.json')) return null;
  const key = new URL(url);
  for (const k of [...key.searchParams.keys()]) if (TRACKING.test(k)) key.searchParams.delete(k);
  return key.toString();
}

/** How long an answer may be shared: [fresh seconds, seconds an old copy may still be shown]. Null = never. */
export function lifetime(res: Response, page: boolean): [number, number] | null {
  if (res.status !== 200 || res.headers.has('set-cookie')) return null;
  if (page) return [PAGE_SECONDS, PAGE_STALE];
  const cc = res.headers.get('cache-control') ?? '';
  const fresh = Number(/s-maxage=(\d+)/.exec(cc)?.[1] ?? 0);
  if (!/\bpublic\b|s-maxage/.test(cc) || /private|no-store/.test(cc) || !fresh) return null;
  // no stale time given = a ready-made route Next.js refreshes (the weather files): show the old copy meanwhile, as Vercel does
  return [fresh, Math.min(Number(/stale-while-revalidate=(\d+)/.exec(cc)?.[1] ?? MAX_STALE), MAX_STALE)];
}

function toVisitor(hit: Response, state: string): Response {
  const res = new Response(hit.body, hit);
  const cc = res.headers.get(CC);
  if (cc) res.headers.set('cache-control', cc);
  for (const h of [AT, TTL, CC, 'age', 'expires']) res.headers.delete(h);
  res.headers.set('x-jk-cache', state);
  return res;
}

const refreshing = new Map<string, number>();

export async function edgeCached(req: Request, ctx: Ctx, load: () => Promise<Response>): Promise<Response> {
  const url = new URL(req.url);
  const key = keyFor(req, url);
  if (!key) return load();
  const cache = (caches as unknown as { default: Cache }).default;

  const keep = (res: Response): Response => {
    const life = lifetime(res, isPage(url.pathname));
    if (!life) return res;
    const copy = new Response(res.clone().body, res);
    copy.headers.set(AT, String(Date.now()));
    copy.headers.set(TTL, life.join(','));
    copy.headers.set(CC, res.headers.get('cache-control') ?? '');
    copy.headers.set('cache-control', `public, max-age=${KEEP}`);
    copy.headers.delete('vary');
    ctx.waitUntil(cache.put(key, copy).catch((e) => console.error('cache put failed', e)));
    return res;
  };

  const hit = await cache.match(key).catch(() => undefined);
  if (!hit) return keep(await load());

  const age = (Date.now() - Number(hit.headers.get(AT))) / 1000;
  const [fresh, stale] = (hit.headers.get(TTL) ?? '0,0').split(',').map(Number);
  if (age < fresh) return toVisitor(hit, 'hit');

  if (age < fresh + stale) {
    // one refresh at a time; a lost one may be tried again after 15 seconds
    if (Date.now() - (refreshing.get(key) ?? 0) > 15_000) {
      refreshing.set(key, Date.now());
      ctx.waitUntil(
        load()
          .then(async (r) => {
            keep(r);
            await r.body?.cancel();
          })
          .catch((e) => console.error('refresh failed', e))
          .finally(() => refreshing.delete(key)),
      );
    }
    return toVisitor(hit, 'stale');
  }

  // Too old to show unless the site cannot make a new one.
  const res = await load().catch(() => null);
  if (res && res.status < 500) return keep(res);
  return toVisitor(hit, 'old');
}
