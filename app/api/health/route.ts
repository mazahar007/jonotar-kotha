import { ok } from '@/lib/api';
import { getSupabase, isConfigured, supabaseProblem } from '@/lib/supabase';

/**
 * Health + setup check. `env` only says whether each variable is present
 * (never its value), so a missing Vercel setting can be spotted from the
 * browser: /api/health.
 */
/** Read-only probe: does each table exist and answer a 1-row select? */
async function probeTables(): Promise<Record<string, string> | null> {
  const supa = getSupabase();
  if (!supa) return null;
  const out: Record<string, string> = {};
  for (const t of ['categories', 'reports', 'members', 'roads', 'social_posts', 'settings']) {
    try {
      const { error } = await supa.from(t).select('id', { head: true, count: 'exact' }).limit(1);
      out[t] = error ? `${(error.code || 'no-code').toString().slice(0, 12)}: ${(error.message || '').slice(0, 90)}` : 'ok';
    } catch {
      out[t] = 'unreachable';
    }
  }
  return out;
}

export async function GET() {
  const has = (k: string) => Boolean(process.env[k] && process.env[k]!.trim());
  const url = has('SUPABASE_URL') || has('NEXT_PUBLIC_SUPABASE_URL');
  const key = has('SUPABASE_SERVICE_ROLE_KEY');
  const missing: string[] = [];
  if (!url) missing.push('NEXT_PUBLIC_SUPABASE_URL');
  if (!key) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  if (!has('ADMIN_PASSCODE')) missing.push('ADMIN_PASSCODE');
  if (!has('SESSION_SECRET')) missing.push('SESSION_SECRET');
  return ok({
    ok: true,
    supabase: isConfigured(),
    problem: supabaseProblem(),
    app: 'jonotar-kotha',
    env: { supabase_url: url, service_role_key: key, admin_passcode: has('ADMIN_PASSCODE'), session_secret: has('SESSION_SECRET') },
    tables: await probeTables(),
    missing,
  });
}
