import { NextRequest } from 'next/server';
import { err, ok, okCached } from '@/lib/api';
import { getFooterMenu, setFooterMenu } from '@/lib/settings';

/** GET — footer link columns (public, CDN-cached). PUT — the whole list (admin only, via middleware). */
export async function GET(req: NextRequest) {
  const data = await getFooterMenu();
  return req.nextUrl.searchParams.has('fresh') ? ok(data) : okCached(data, 60);
}

export async function PUT(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!Array.isArray(body)) return err('তালিকা পাওয়া যায়নি');
  try {
    return ok(await setFooterMenu(body));
  } catch {
    return err('সংরক্ষণ করা যায়নি', 500);
  }
}
