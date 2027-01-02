import { NextRequest } from 'next/server';
import { err, ok } from '@/lib/api';
import { sweepInactivity } from '@/lib/points';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Daily inactivity sweep (vercel.json cron, or wrangler.jsonc on Cloudflare). With CRON_SECRET set, Vercel
 * sends it as a Bearer token; without it, only Vercel's cron user-agent is
 * accepted. The sweep is idempotent — running it twice charges nothing twice.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization') ?? '';
  const ua = req.headers.get('user-agent') ?? '';
  const allowed = secret ? auth === `Bearer ${secret}` : ua.startsWith('vercel-cron/');
  if (!allowed) return err('অনুমতি নেই', 401);
  // Cloudflare asks in small batches (cloudflare/worker.ts); Vercel does everyone at once.
  const limit = Number(req.nextUrl.searchParams.get('limit'));
  return ok(await sweepInactivity(limit > 0 ? limit : undefined));
}
