/**
 * বাংলাদেশ আবহাওয়া অধিদপ্তরের সতর্কতার ফিড (Common Alerting Protocol 1.2) পড়া।
 * ফিড: https://cap.bmd.gov.bd/api/cap/rss.xml, ফিডের নিজের কথায় "public domain"।
 * এখানে শুধু পড়া হয়, একটি শব্দও বদলানো বা বানানো হয় না।
 */
import { DISTRICTS, toLatLng } from './places';
import type { OfficialAlert } from './types';

export const BMD_FEED = 'https://cap.bmd.gov.bd/api/cap/rss.xml';
export const BMD_PAGE = 'https://cap.bmd.gov.bd/bmd-cap-alerts/';
const HOST = 'https://cap.bmd.gov.bd/';

const cp = (n: number) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '');
const text = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => cp(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => cp(Number(d)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();

/** একই নামের সব ট্যাগের ভেতরের অংশ (cap: থাকুক বা না থাকুক) */
function all(xml: string, tag: string): string[] {
  const re = new RegExp(`<(?:[a-z]+:)?${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[a-z]+:)?${tag}>`, 'gi');
  return [...xml.matchAll(re)].map((m) => m[1]);
}
const one = (xml: string, tag: string) => text(all(xml, tag)[0] ?? '');
const time = (s: string) => {
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : t;
};

export interface FeedItem {
  id: string;
  link: string;
  title: string;
  text: string;
  at: number;
}

export function parseFeed(xml: string): FeedItem[] {
  if (!/<rss[\s>]/i.test(xml)) throw new Error('not an RSS feed');
  return all(xml, 'item')
    .map((it) => ({ id: one(it, 'guid'), link: one(it, 'link'), title: one(it, 'title'), text: one(it, 'description'), at: time(one(it, 'pubDate')) ?? 0 }))
    .filter((x) => x.link.startsWith(HOST) && x.title);
}

type Pt = [number, number];
const inside = (p: Pt, ring: Pt[]) => {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ay, ax] = ring[i];
    const [by, bx] = ring[j];
    if (ay > p[0] !== by > p[0] && p[1] < ((bx - ax) * (p[0] - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
};

/** প্রতি জেলার ভেতরে ছড়ানো কয়েকটি বিন্দু: সীমানার বিন্দুগুলো মাঝখানের দিকে টেনে নেওয়া */
const SAMPLES = DISTRICTS.map((d) => {
  const ring = d.rings.reduce((a, b) => (b.length > a.length ? b : a));
  const pts: Pt[] = [];
  for (let i = 0; i < ring.length; i += 2) pts.push([ring[i], ring[i + 1]]);
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const out: Pt[] = [toLatLng(cx, cy), [d.lat, d.lng]];
  for (let i = 0; i < pts.length; i += Math.max(1, Math.floor(pts.length / 14))) out.push(toLatLng(cx + (pts[i][0] - cx) * 0.6, cy + (pts[i][1] - cy) * 0.6));
  return { id: d.id, pts: out };
});

/** অধিদপ্তরের আঁকা এলাকার ভেতরে কোন কোন জেলা (জেলার অন্তত এক-তৃতীয়াংশ ভেতরে থাকলে) */
export function districtsIn(polygons: Pt[][]): string[] {
  return SAMPLES.filter((s) => s.pts.filter((p) => polygons.some((r) => inside(p, r))).length / s.pts.length >= 0.34).map((s) => s.id);
}

const SEV = ['Extreme', 'Severe', 'Moderate', 'Minor'];

/** একটি CAP বার্তা। আসল, সবার জন্য দেওয়া সতর্কতা না হলে null (পরীক্ষা, মহড়া, বাতিল) */
export function parseCap(xml: string): { alert: OfficialAlert | null; replaces: string[] } {
  if (!/<(?:cap:)?alert[\s>]/i.test(xml)) throw new Error('not a CAP message');
  const type = one(xml, 'msgType');
  const replaces = /^(update|cancel)$/i.test(type)
    ? one(xml, 'references')
        .split(/\s+/)
        .map((r) => r.split(',')[1])
        .filter(Boolean)
    : [];
  if (one(xml, 'status') !== 'Actual' || !/^(alert|update)$/i.test(type)) return { alert: null, replaces };
  const infos = all(xml, 'info');
  const info = infos.find((i) => /^bn/i.test(one(i, 'language'))) ?? infos[0];
  if (!info) return { alert: null, replaces };
  const areas = all(info, 'area');
  const polygons = areas.flatMap((a) =>
    all(a, 'polygon').map((p) =>
      text(p)
        .split(/\s+/)
        .map((q) => q.split(',').map(Number) as Pt)
        .filter((q) => q.length === 2 && q.every(Number.isFinite))
    )
  );
  const sent = time(one(xml, 'sent')) ?? 0;
  const sev = one(info, 'severity');
  const web = one(info, 'web');
  return {
    replaces,
    alert: {
      id: one(xml, 'identifier'),
      sent,
      from: time(one(info, 'onset')) ?? time(one(info, 'effective')) ?? sent,
      until: time(one(info, 'expires')),
      severity: (SEV.includes(sev) ? sev : 'Unknown') as OfficialAlert['severity'],
      event: one(info, 'event'),
      headline: one(info, 'headline') || one(info, 'event'),
      text: one(info, 'description'),
      advice: one(info, 'instruction'),
      lang: /^bn/i.test(one(info, 'language')) ? 'bn' : 'en',
      areas: areas.map((a) => one(a, 'areaDesc')).filter(Boolean),
      districts: polygons.length ? districtsIn(polygons) : null,
      url: web.startsWith(HOST) ? web : BMD_PAGE,
    },
  };
}

/** ফিড আর তার প্রতিটি বার্তা একসঙ্গে। কোনো একটি বার্তা না খুললে ফিডের ছোট লেখাটাই থাকে, মেয়াদ "জানা যায়নি" */
export async function readAlerts(get: (url: string) => Promise<string>): Promise<OfficialAlert[]> {
  const items = parseFeed(await get(BMD_FEED)).slice(0, 8);
  const gone = new Set<string>();
  const got = await Promise.all(
    items.map(async (it): Promise<OfficialAlert | null> => {
      try {
        const { alert, replaces } = parseCap(await get(it.link));
        replaces.forEach((r) => gone.add(r));
        return alert;
      } catch {
        return { id: it.id, sent: it.at, from: it.at, until: null, severity: 'Unknown', event: '', headline: it.title, text: it.text, advice: '', lang: /[\u0980-\u09ff]/.test(it.title) ? 'bn' : 'en', areas: [], districts: null, url: BMD_PAGE };
      }
    })
  );
  return got.filter((a): a is OfficialAlert => !!a && !gone.has(a.id)).sort((a, b) => b.sent - a.sent);
}

/** এখনো চালু? মেয়াদ না জানা বার্তা তিন দিন পর্যন্ত চালু ধরা হয় */
export const isLive = (a: OfficialAlert, now: number) => (a.until != null ? a.until > now : now - a.sent < 72 * 3600e3);
