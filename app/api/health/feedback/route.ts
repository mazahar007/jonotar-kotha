import { NextRequest } from 'next/server';
import { err, ok } from '@/lib/api';
import { addHealthFeedback, HealthError } from '@/lib/health';

export const dynamic = 'force-dynamic';

// Light per-IP throttle so the "তথ্য ভুল?" box cannot be flooded.
const g = globalThis as unknown as { __jkHealthFb?: Map<string, number[]> };
function tooMany(ip: string): boolean {
  if (!g.__jkHealthFb) g.__jkHealthFb = new Map();
  const now = Date.now();
  const hits = (g.__jkHealthFb.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  hits.push(now);
  g.__jkHealthFb.set(ip, hits);
  return hits.length > 8;
}

/** Public: "তথ্য ভুল? জানান" — a visitor reports outdated or wrong health info. */
export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  if (tooMany(ip)) return err('অনেকবার পাঠানো হয়েছে — কিছুক্ষণ পর আবার চেষ্টা করুন', 429);
  try {
    await addHealthFeedback(await req.json().catch(() => ({})));
    return ok({ ok: true }, 201);
  } catch (e) {
    return e instanceof HealthError ? err(e.message, e.status) : err('পাঠানো যায়নি', 500);
  }
}
