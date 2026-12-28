import { countryUrl, fromCountry, getJson } from '@/lib/weather/api';

/** ৬৪ জেলার পূর্বাভাস, আধা ঘণ্টায় সর্বোচ্চ একবার বানানো। না পেলে পাতা নিজেই উৎস থেকে আনে। */
export const dynamic = 'force-static';
export const revalidate = 1800;

export async function GET() {
  try {
    return Response.json(fromCountry(await getJson(countryUrl, 20000), Date.now()));
  } catch (e) {
    console.error('country weather failed:', e instanceof Error ? e.message : e);
    if (process.env.NEXT_PHASE !== 'phase-production-build') throw e;
    return Response.json({ ok: false, at: Date.now(), t0: 0, steps: 0, rows: {} });
  }
}
