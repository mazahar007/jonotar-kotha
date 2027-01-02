import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cached: SupabaseClient | null = null;
let attempted = false;
let problem: string | null = null;

/** Strip whitespace and wrapping quotes that sneak in when pasting into Vercel. */
function clean(v: string | undefined): string {
  return (v ?? '').trim().replace(/^["'`]+|["'`]+$/g, '').trim();
}

/**
 * Normalise the project URL: add https:// when missing and drop a trailing
 * slash or an API path (/rest/v1, /auth/v1) pasted by mistake.
 */
export function normalizeSupabaseUrl(raw: string | undefined): string {
  let u = clean(raw);
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  return u.replace(/\/(rest|auth|storage|realtime)\/v1\/?$/i, '').replace(/\/+$/, '');
}

/* The full area lists (4,500+ unions, about 1 MB) almost never change. On Vercel one long-lived server keeps
   them in memory; Cloudflare starts many short-lived ones, and each would download them again and use up
   the database's monthly traffic. So there they are kept in Cloudflare's own cache for a few hours. */
const AREA_LISTS = /\/rest\/v1\/(divisions|districts|upazilas|thanas|unions)\?select=\*&/;
const AREA_SECONDS = 6 * 3600;
let freshUntil = 0;
/** An admin changed an area: read the lists from the database for a minute, which also renews the kept copy. */
export function forgetAreaLists() {
  freshUntil = Date.now() + 60_000;
}

const sharedFetch: typeof fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const store = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  if (!store || (init?.method ?? 'GET') !== 'GET' || !AREA_LISTS.test(url)) return fetch(input, init);
  const key = `https://area-lists.internal/?u=${encodeURIComponent(url)}`;
  if (Date.now() > freshUntil) {
    const hit = await store.match(key).catch(() => undefined);
    if (hit) return hit;
  }
  const res = await fetch(input, init);
  if (res.status !== 200) return res;
  const body = await res.text();
  const copy = () => new Response(body, { headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${AREA_SECONDS}` } });
  await store.put(key, copy()).catch(() => undefined);
  return copy();
};

/** Server-side Supabase client with the service-role key. Never expose to the browser. */
export function getSupabase(): SupabaseClient | null {
  if (attempted) return cached;
  attempted = true;
  // Read at request time (dynamic lookup) so build-time inlining can't hide a value.
  const env = (k: string) => process.env[k];
  const url = normalizeSupabaseUrl(env('SUPABASE_URL') || env('NEXT_PUBLIC_SUPABASE_URL'));
  const key = clean(env('SUPABASE_SERVICE_ROLE_KEY'));
  if (!url || !key) return null;
  try {
    cached = createClient(url, key, { auth: { persistSession: false }, global: { fetch: sharedFetch } });
  } catch (e) {
    // Remember WHY (message only — never the values) so /api/health can say.
    problem = e instanceof Error ? e.message.slice(0, 160) : 'createClient failed';
    cached = null;
  }
  return cached;
}

export function isConfigured(): boolean {
  return getSupabase() !== null;
}

/** Why the client could not be created (null when fine or simply not configured). */
export function supabaseProblem(): string | null {
  getSupabase();
  return problem;
}
