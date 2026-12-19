import { NextRequest } from 'next/server';
import { err, ok, okCached } from '@/lib/api';
import { getNavMenu, setNavMenu } from '@/lib/settings';

/**
 * GET /api/nav-menu — the header menu (public, CDN-cached 60 s).
 * PUT /api/nav-menu — the whole list in order (admin only: middleware blocks every
 *     non-GET write outside the public allowlist).
 */
export async function GET(req: NextRequest) {
  const data = await getNavMenu();
  return req.nextUrl.searchParams.has('fresh') ? ok(data) : okCached(data, 60);
}

export async function PUT(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!Array.isArray(body)) return err('তালিকা পাওয়া যায়নি');
  try {
    return ok(await setNavMenu(body));
  } catch {
    return err('সংরক্ষণ করা যায়নি', 500);
  }
}
