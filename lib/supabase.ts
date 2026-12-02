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
    cached = createClient(url, key, { auth: { persistSession: false } });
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
