import { BMD_FEED, readAlerts } from '@/lib/weather/cap';
import type { AlertFeed } from '@/lib/weather/types';

/**
 * আবহাওয়া অধিদপ্তরের সতর্কতা, ১০ মিনিটে সর্বোচ্চ একবার পড়া হয়; যত ভিজিটরই আসুক সবাই একই জমা কপি পায়।
 * /api-র বাইরে রাখা ইচ্ছা করে: middleware প্রতিটি /api কলে সার্ভার জাগায়, এখানে সেটা লাগে না।
 * অধিদপ্তরের সাইট না খুললে আগের কপিই থাকে, তার ভেতরের `at` দেখে পাতা বলে দেয় সেটা কত পুরোনো।
 */
export const dynamic = 'force-static';
export const revalidate = 600;

async function get(url: string): Promise<string> {
  const r = await fetch(url, { signal: AbortSignal.timeout(12000), headers: { accept: 'application/xml' } });
  if (!r.ok) throw new Error(`${url} ${r.status}`);
  // তিন লাখ অক্ষরের বেশি কোনো সতর্কতা হয় না; অচেনা বড় ফাইল পড়ি না
  const t = await r.text();
  if (t.length > 300_000) throw new Error('too large');
  return t;
}

export async function GET() {
  try {
    const body: AlertFeed = { ok: true, at: Date.now(), alerts: await readAlerts(get) };
    return Response.json(body);
  } catch (e) {
    console.error('BMD alerts failed:', BMD_FEED, e instanceof Error ? e.message : e);
    // বিল্ডের সময় আগের কপি নেই, তাই "পাওয়া যায়নি" লিখে রাখি; চলার সময় ভুল ছুড়লে Next আগের কপিই দেয়
    if (process.env.NEXT_PHASE !== 'phase-production-build') throw e;
    return Response.json({ ok: false, at: Date.now(), alerts: [] } satisfies AlertFeed);
  }
}
