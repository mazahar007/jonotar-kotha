import { NextRequest } from 'next/server';
import { err, ok, okCached } from '@/lib/api';
import { getHomeSections, setHomeSections } from '@/lib/settings';

/**
 * GET /api/home-sections — the home page's section order, visibility and headings (public).
 * PUT /api/home-sections — the whole list, in order (admin only, enforced by middleware for
 *     every non-GET write outside the public allowlist).
 */
export async function GET(req: NextRequest) {
  const data = await getHomeSections();
  return req.nextUrl.searchParams.has('fresh') ? ok(data) : okCached(data, 30);
}

export async function PUT(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!Array.isArray(body)) return err('তালিকা পাওয়া যায়নি');
  try {
    return ok(await setHomeSections(body));
  } catch {
    return err('সংরক্ষণ করা যায়নি', 500);
  }
}
