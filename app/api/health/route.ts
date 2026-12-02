import { ok } from '@/lib/api';
import { isConfigured, supabaseProblem } from '@/lib/supabase';

/**
 * Health + setup check. `env` only says whether each variable is present
 * (never its value), so a missing Vercel setting can be spotted from the
 * browser: /api/health.
 */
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
    missing,
  });
}
