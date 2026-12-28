import { countryUrl, fromCountry, fromMetCountry, getJson, metNoUrl } from '@/lib/weather/api';
import { DISTRICTS } from '@/lib/weather/places';

/** ৬৪ জেলার পূর্বাভাস, আধা ঘণ্টায় সর্বোচ্চ একবার বানানো। না পেলে পাতা নিজেই উৎস থেকে আনে। */
export const dynamic = 'force-static';
export const revalidate = 1800;

/** MET Norway চায় প্রতিটি সাইট নিজের পরিচয় দিক, আর একসঙ্গে বেশি কল না করুক */
async function metNorway() {
  const headers = { 'User-Agent': `jonotar-kotha-weather ${process.env.NEXT_PUBLIC_SITE_URL || 'https://jonotarkotha.vercel.app'}` };
  const out: (unknown | null)[] = DISTRICTS.map(() => null);
  let next = 0;
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (next < DISTRICTS.length) {
        const i = next++;
        try {
          out[i] = await getJson(metNoUrl(DISTRICTS[i]), 8000, headers);
        } catch {
          /* একটি জেলা না পেলে বাকিগুলো চলে */
        }
      }
    })
  );
  return fromMetCountry(out, Date.now());
}

export async function GET() {
  try {
    try {
      return Response.json(fromCountry(await getJson(countryUrl, 15000), Date.now()));
    } catch (e) {
      console.warn('Open-Meteo country failed, trying MET Norway:', e instanceof Error ? e.message : e);
      return Response.json(await metNorway());
    }
  } catch (e) {
    console.error('country weather failed:', e instanceof Error ? e.message : e);
    if (process.env.NEXT_PHASE !== 'phase-production-build') throw e;
    return Response.json({ ok: false, at: Date.now(), t0: 0, steps: 0, rows: {} });
  }
}
