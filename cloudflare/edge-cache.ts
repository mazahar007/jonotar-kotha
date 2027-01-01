/**
 * Shared cache in front of the site, kept in the Cloudflare data centre that answers the visitor.
 *
 * Vercel's CDN kept answers marked `public, s-maxage=…` (okCached in lib/api.ts) for everyone.
 * Cloudflare does not do that for a Worker by itself, so without this every visitor would cost
 * a database query. Three kinds of answers are kept, and nothing else:
 *
 * 1. Answers the site itself marked public with s-maxage (okCached).
 * 2. Answers marked X-Jk-Share (okShared): the version a visitor without a login gets.
 * 3. The pages in SAME_FOR_ALL, for PAGE_SECONDS, and only for visitors who are not logged in.
 *    These pages are made on the server without looking at who is asking.
 *
 * Someone who has just posted or changed something (the jk_fresh cookie) and every admin always get a
 * newly made answer, and that answer replaces the kept one, so others near them see the change too.
 */

/** Do not add a page here that reads cookies or the member on the server. */
const SAME_FOR_ALL = /^\/(|reports|reports\/\d+|roads|roads\/\d+|map|health|blood|social|broadcasts|broadcasts\/\d+)$/;
const PAGE_SECONDS = 30;
const PAGE_STALE = 60;
/** An old copy is shown at most this long while a new one is made … */
const MAX_STALE = 3600;
/** … and kept this long for when the source is down. */
const KEEP = 86_400;
const AT = 'x-jk-at';
const TTL = 'x-jk-ttl';
const CC = 'x-jk-cc';
const SHARE = 'x-jk-share';
const FRESH_COOKIE = 'jk_fresh=1; Path=/; Max-Age=45; HttpOnly; Secure; SameSite=Lax';
/** Logging in, location pings and push sign-ups change nothing that others see. */
const QUIET_WRITE = /^\/api\/(auth|members\/log|member-auth|push|live-shares|dm)(\/|$|in|out)/;
/** Link tracking that Facebook and others add, and the way past the 3D intro: same page, so the same copy. */
const TRACKING = /^(intro|fbclid|gclid|mibextid|utm_\w+)$/;

interface Ctx {
  waitUntil(p: Promise<unknown>): void;
}
interface Plan {
  key: string;
  page: boolean;
  /** may this request be answered from the kept copy? */
  read: boolean;
}

/** How this request may use the cache, or null when it must go straight to the site. */
function planFor(req: Request, url: URL): Plan | null {
  if (req.method !== 'GET' || req.headers.has('authorization') || req.headers.has('range')) return null;
  const page = SAME_FOR_ALL.test(url.pathname);
  const cookie = req.headers.get('cookie') ?? '';
  const admin = /(^|;\s*)jk_session=/.test(cookie);
  if (page) {
    // in-page navigation asks for the same address in another format
    if (req.headers.has('rsc') || req.headers.has('next-router-prefetch') || url.searchParams.has('_rsc')) return null;
    if (admin || /(^|;\s*)jk_member=/.test(cookie)) return null;
    // a first visit to the home page: next.config.ts decides whether to open the 3D intro
    if (url.pathname === '/' && req.headers.get('sec-fetch-mode') === 'navigate' && !/(^|;\s*)jk_intro=/.test(cookie) && !url.searchParams.has('intro')) return null;
  } else if (!url.pathname.startsWith('/api/') && !url.pathname.endsWith('.json')) return null;
  const key = new URL(url);
  for (const k of [...key.searchParams.keys()]) if (TRACKING.test(k)) key.searchParams.delete(k);
  return { key: key.toString(), page, read: !admin && !/(^|;\s*)jk_fresh=/.test(cookie) };
}

/** How long an answer may be shared: [fresh seconds, seconds an old copy may still be shown]. Null = never. */
export function lifetime(res: Response, page: boolean): [number, number] | null {
  if (res.status !== 200 || res.headers.has('set-cookie')) return null;
  if (page) return [PAGE_SECONDS, PAGE_STALE];
  const cc = res.headers.get('cache-control') ?? '';
  if (/private|no-store/.test(cc)) return null;
  const share = Number(res.headers.get(SHARE) ?? 0);
  if (share > 0) return [share, share * 3];
  const fresh = Number(/s-maxage=(\d+)/.exec(cc)?.[1] ?? 0);
  if (!fresh) return null;
  // no stale time given = a ready-made route Next.js refreshes (the weather files): show the old copy meanwhile, as Vercel does
  return [fresh, Math.min(Number(/stale-while-revalidate=(\d+)/.exec(cc)?.[1] ?? MAX_STALE), MAX_STALE)];
}

function toVisitor(hit: Response, state: string): Response {
  const res = new Response(hit.body, hit);
  const cc = res.headers.get(CC);
  if (cc) res.headers.set('cache-control', cc);
  else res.headers.delete('cache-control');
  for (const h of [AT, TTL, CC, SHARE, 'age', 'expires']) res.headers.delete(h);
  res.headers.set('x-jk-cache', state);
  return res;
}

const refreshing = new Map<string, number>();

export async function edgeCached(req: Request, ctx: Ctx, load: () => Promise<Response>): Promise<Response> {
  const url = new URL(req.url);
  if (req.method !== 'GET' && req.method !== 'HEAD' && url.pathname.startsWith('/api/') && !QUIET_WRITE.test(url.pathname)) {
    const res = await load();
    if (!res.ok) return res;
    const out = new Response(res.body, res);
    out.headers.append('set-cookie', FRESH_COOKIE);
    return out;
  }
  const plan = planFor(req, url);
  if (!plan) return load();
  const { key, page } = plan;
  const cache = (caches as unknown as { default: Cache }).default;

  const keep = (res: Response): Response => {
    const life = lifetime(res, page);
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

  const hit = plan.read ? await cache.match(key).catch(() => undefined) : undefined;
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

/**
 * How long the visitor's own browser may keep an answer. Every page asks for the menus, the logo and the
 * settings; asking once in a few minutes instead of on each page saves most of a visit's requests.
 * Zero for everything a member or visitor can change themselves.
 */
export function browserSeconds(path: string, cacheControl: string): number {
  const shared = Number(/s-maxage=(\d+)/.exec(cacheControl)?.[1] ?? 0);
  if (!shared) return 0;
  if (/^\/api\/brand\//.test(path)) return 600;
  if (/^\/api\/(settings|nav-menu|footer-menu|home-sections|brand|services|categories|push\/vapid-key)$/.test(path)) return 120;
  if (/^\/api\/(locations|health-services|map\/(base|tile|mini|travel|where)|bazar$|crop-prices$)/.test(path)) return Math.min(shared, 600);
  return 0;
}
