import { NextRequest } from 'next/server';
import { err, ok, okCached } from '@/lib/api';
import { getAgroHubExtra, setAgroHubExtra } from '@/lib/settings';

/** GET — the admin's extra হাব options (public, CDN-cached). PUT — the whole list (admin only, via middleware). */
export async function GET(req: NextRequest) {
  const data = await getAgroHubExtra();
  return req.nextUrl.searchParams.has('fresh') ? ok(data) : okCached(data, 30);
}

export async function PUT(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!Array.isArray(body)) return err('তালিকা পাওয়া যায়নি');
  try {
    return ok(await setAgroHubExtra(body));
  } catch {
    return err('সংরক্ষণ করা যায়নি', 500);
  }
}
