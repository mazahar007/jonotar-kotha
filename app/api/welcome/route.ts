import { createHash } from 'crypto';
import { NextRequest } from 'next/server';
import { err, ok, requireAdmin } from '@/lib/api';
import { getWelcome, updateWelcome } from '@/lib/settings';

export const dynamic = 'force-dynamic';

/**
 * Phase 31 — স্বাগত বার্তা.
 * GET  /api/welcome — public. The popup settings plus `visitor`: a short salted
 *      hash of the caller's IP. The raw IP is never stored or returned; the
 *      browser remembers the hash it last saw the popup for and shows it
 *      again only when the hash (i.e. the IP) changes.
 * PUT  /api/welcome — admin only (also enforced by the middleware).
 */
function visitorKey(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const ip = forwarded || req.headers.get('x-real-ip')?.trim() || 'local';
  const salt = process.env.SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || 'jonotar-kotha';
  return createHash('sha256').update(`${salt}|${ip}`).digest('hex').slice(0, 16);
}

export async function GET(req: NextRequest) {
  const cfg = await getWelcome();
  return Response.json(
    { ...cfg, visitor: visitorKey(req) },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function PUT(req: NextRequest) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const body = await req.json().catch(() => ({}));
  try {
    return ok(await updateWelcome(body));
  } catch {
    return err('সংরক্ষণ করা যায়নি');
  }
}
