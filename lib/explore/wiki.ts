import { airKm } from './plan';
import type { Place } from './data';

/**
 * The text and photo of a book, read live from Bangla Wikipedia by the visitor's own browser.
 * No server of ours and no key: the MediaWiki API allows any site with origin=*.
 * Text is CC BY-SA 4.0 and each photo has its own free licence, so the reader always shows both credits.
 */
export interface Article {
  title: string;
  url: string;
  sections: { heading: string; text: string }[];
  photo: { src: string; page: string; artist: string; licence: string } | null;
}

const API = 'https://bn.wikipedia.org/w/api.php';
const call = async (q: Record<string, string>, signal?: AbortSignal) => {
  const r = await fetch(`${API}?${new URLSearchParams({ format: 'json', formatversion: '2', origin: '*', ...q })}`, { signal });
  if (!r.ok) throw new Error(`wikipedia ${r.status}`);
  return r.json();
};

interface Page {
  title: string;
  missing?: boolean;
  extract?: string;
  fullurl?: string;
  pageimage?: string;
  thumbnail?: { source: string };
  coordinates?: { lat: number; lon: number }[];
  pageprops?: { disambiguation?: string };
}
const PROPS = {
  action: 'query',
  prop: 'extracts|pageimages|coordinates|pageprops|info',
  explaintext: '1',
  exsectionformat: 'wiki',
  piprop: 'thumbnail|name',
  pithumbsize: '800',
  pilicense: 'free',
  inprop: 'url',
  ppprop: 'disambiguation',
};

/** Right article: has text, is not a list of meanings, and (when it has a point) is near our place. */
const fits = (pg: Page | undefined, p: Place) => {
  if (!pg || pg.missing || !pg.extract || pg.pageprops?.disambiguation !== undefined) return false;
  const c = pg.coordinates?.[0];
  return !c || airKm(p, { lat: c.lat, lng: c.lon }) < 60;
};
const words = (s: string) => s.split(/[\s,()'’\-]+/).filter((w) => w.length > 2);

/** Headings that are only useful on Wikipedia itself. */
const SKIP = /^(তথ্যসূত্র|বহিঃসংযোগ|আরও দেখুন|আরো দেখুন|চিত্রশালা|চিত্রসমূহ|গ্যালারি|গ্যালারী|টীকা|আরও পড়ুন|পাদটীকা|গ্রন্থপঞ্জি)/;

export function parseSections(extract: string): Article['sections'] {
  const out: Article['sections'] = [{ heading: '', text: '' }];
  for (const line of extract.split('\n')) {
    const h = line.match(/^(=+)\s*(.*?)\s*\1$/);
    if (h) out.push({ heading: h[2], text: '' });
    else if (line.trim()) out[out.length - 1].text += (out[out.length - 1].text ? '\n' : '') + line.trim();
  }
  return out.filter((s) => s.text && !SKIP.test(s.heading));
}

const cache = new Map<string, Article | null>();

/** null = Wikipedia has no fitting article; throws when it can't be reached. */
export async function readArticle(p: Place, signal?: AbortSignal): Promise<Article | null> {
  if (cache.has(p.id)) return cache.get(p.id)!;
  try {
    return await fetchArticle(p, signal);
  } catch (e) {
    // no internet: a copy the visitor kept for the road
    const kept = signal?.aborted ? null : await keptArticle(p.id);
    if (kept) return kept;
    throw e;
  }
}

async function fetchArticle(p: Place, signal?: AbortSignal): Promise<Article | null> {
  let pg: Page | undefined = (await call({ ...PROPS, titles: p.wiki, redirects: '1' }, signal)).query?.pages?.[0];
  if (!fits(pg, p)) {
    // renamed article: look for the name, only among articles around the same spot
    const q = await call({ ...PROPS, generator: 'search', gsrsearch: `${p.name} nearcoord:40km,${p.lat},${p.lng}`, gsrlimit: '1' }, signal);
    pg = q.query?.pages?.[0];
    if (!fits(pg, p) || !words(p.name).some((w) => pg!.title.includes(w))) pg = undefined;
  }
  let art: Article | null = null;
  if (pg) {
    art = { title: pg.title, url: pg.fullurl ?? `https://bn.wikipedia.org/wiki/${encodeURIComponent(pg.title)}`, sections: parseSections(pg.extract!), photo: null };
    if (pg.pageimage && pg.thumbnail) {
      // no photo without its photographer and licence
      const f = await call({ action: 'query', titles: `File:${pg.pageimage}`, prop: 'imageinfo', iiprop: 'url|extmetadata', iiextmetadatafilter: 'Artist|LicenseShortName' }, signal).catch(() => null);
      const ii = f?.query?.pages?.[0]?.imageinfo?.[0];
      const licence = ii?.extmetadata?.LicenseShortName?.value;
      if (ii && licence)
        art.photo = {
          src: pg.thumbnail.source,
          page: ii.descriptionurl,
          artist: new DOMParser().parseFromString(ii.extmetadata.Artist?.value ?? '', 'text/html').body.textContent?.trim().slice(0, 80) || 'নাম দেওয়া নেই',
          licence,
        };
    }
  }
  cache.set(p.id, art);
  return art;
}

/* ------------------------------ copies for the road ------------------------------ */

const KEPT = 'jk-travel-books';
const key = (id: string, what: 'text' | 'photo') => `/travel/explore/kept/${id}/${what}`;

/** Keep a book's text and photo (with its credits) in this browser. false = nothing to keep. */
export async function keepArticle(p: Place): Promise<boolean> {
  const a = await readArticle(p);
  if (!a) return false;
  const c = await caches.open(KEPT);
  await c.put(key(p.id, 'text'), Response.json(a));
  // blob: = it came from the kept copy itself
  if (a.photo && !a.photo.src.startsWith('blob:')) {
    const r = await fetch(a.photo.src).catch(() => null);
    if (r?.ok) await c.put(key(p.id, 'photo'), r);
  }
  return true;
}

async function keptArticle(id: string): Promise<Article | null> {
  try {
    const c = await caches.open(KEPT);
    const r = await c.match(key(id, 'text'));
    if (!r) return null;
    const a = (await r.json()) as Article;
    const photo = a.photo && (await c.match(key(id, 'photo')));
    if (a.photo) a.photo = photo ? { ...a.photo, src: URL.createObjectURL(await photo.blob()) } : null;
    return a;
  } catch {
    return null;
  }
}
