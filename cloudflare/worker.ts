// The Cloudflare entry point: the site itself is the worker OpenNext makes from the Next.js build.
// This file adds what Vercel did around it: a shared cache, the visitor's real IP and the daily job.
// @ts-ignore made by `npm run cf:build`
import site from '../.open-next/worker.js';
import { browserSeconds, edgeCached } from './edge-cache';

interface Env {
  CRON_SECRET?: string;
  /** How many members one run of the inactivity sweep may handle (3 database calls each). */
  CRON_BATCH?: string;
}
interface Ctx {
  waitUntil(p: Promise<unknown>): void;
}

/** Cloudflare puts the visitor's IP in its own header; the first x-forwarded-for entry can be faked by the caller. */
function withRealIp(req: Request): Request {
  const ip = req.headers.get('cf-connecting-ip');
  if (!ip) return req;
  const headers = new Headers(req.headers);
  headers.set('x-forwarded-for', ip);
  return new Request(req, { headers });
}

export default {
  async fetch(req: Request, env: Env, ctx: Ctx): Promise<Response> {
    const res = await edgeCached(req, ctx, () => site.fetch(withRealIp(req), env, ctx));
    const cc = res.headers.get('cache-control') ?? '';
    const marked = res.headers.has('x-jk-share');
    if (!marked && !/s-maxage/.test(cc)) return res;
    // s-maxage is meant for shared caches, not for the browser or a proxy in front of this Worker
    const out = new Response(res.body, res);
    out.headers.delete('x-jk-share');
    const fresh = /jk_(session|fresh)=/.test(req.headers.get('cookie') ?? '');
    // a ready-made page fetched ahead of a tap (the SOS button is on every page): once in five minutes is enough
    const ahead = req.headers.has('rsc') && /s-maxage=31536000/.test(cc);
    const seconds = fresh ? 0 : ahead ? 300 : browserSeconds(new URL(req.url).pathname, cc);
    out.headers.set('cache-control', seconds ? `private, max-age=${seconds}` : 'private, max-age=0, must-revalidate');
    return out;
  },

  async scheduled(_event: unknown, env: Env, ctx: Ctx): Promise<void> {
    const batch = Number(env.CRON_BATCH) || 12;
    const res: Response = await site.fetch(
      new Request(`https://cron.internal/api/cron/inactivity?limit=${batch}`, {
        headers: env.CRON_SECRET ? { authorization: `Bearer ${env.CRON_SECRET}` } : { 'user-agent': 'vercel-cron/1.0' },
      }),
      env,
      ctx,
    );
    console.log('inactivity sweep', res.status, await res.text());
    if (!res.ok) throw new Error(`inactivity sweep failed: ${res.status}`);
  },
};
