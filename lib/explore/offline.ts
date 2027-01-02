import { PLACE } from './data';
import { keepArticle } from './wiki';

/**
 * Keeping the travel library for places without internet. The page, its code and the picture go into a cache
 * that the site's service worker (public/sw.js) already looks in; books go in through keepArticle.
 */
const PAGE = '/travel/explore';
const CACHE = 'jk-travel-page';
const FLAG = 'jk_travel_offline';

export const canKeep = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'caches' in window && isSecureContext;
export const keptOn = (): string => {
  try {
    return localStorage.getItem(FLAG) ?? '';
  } catch {
    return '';
  }
};

/** Save or refresh the page and all of its code, then drop files of older versions. */
export async function keepPage(): Promise<void> {
  // without the site's service worker the copy could never be opened again
  await Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('no service worker')), 8000))]);
  // parts that load only when asked for, so that their files are in the document too
  await Promise.all([import('@/components/explore/Library3D'), import('@/components/explore/engine'), import('@/components/explore/DayMap3D'), import('@/components/explore/dayScene')]);
  const files = new Set([PAGE, '/explore/library.webp', '/offline', '/manifest.json', '/icons/icon-192.png']);
  const add = (u: string | null) => {
    if (!u) return;
    const x = new URL(u, location.href);
    if (x.origin === location.origin && x.pathname.startsWith('/_next/static/')) files.add(x.pathname + x.search);
  };
  document.querySelectorAll('script[src]').forEach((e) => add(e.getAttribute('src')));
  document.querySelectorAll('link[rel="stylesheet"], link[rel="preload"], link[rel="modulepreload"]').forEach((e) => add(e.getAttribute('href')));
  performance.getEntriesByType('resource').forEach((e) => add(e.name));
  const c = await caches.open(CACHE);
  await Promise.all(
    [...files].map(async (f) => {
      const r = await fetch(f, { cache: f === PAGE ? 'no-store' : 'default' });
      if (!r.ok) throw new Error(`${f} ${r.status}`);
      await c.put(f, r);
    })
  );
  for (const k of await c.keys()) if (!files.has(new URL(k.url).pathname + new URL(k.url).search)) await c.delete(k);
  try {
    localStorage.setItem(FLAG, new Date().toISOString());
  } catch {
    /* kept, only not remembered */
  }
}

/** Keep the chosen books; returns how many made it. */
export async function keepBooks(ids: string[], step: (done: number) => void): Promise<number> {
  let ok = 0;
  for (let i = 0; i < ids.length; i++) {
    if (await keepArticle(PLACE[ids[i]]).catch(() => false)) ok++;
    step(i + 1);
  }
  return ok;
}

export async function dropKept(): Promise<void> {
  await Promise.all([caches.delete(CACHE), caches.delete('jk-travel-books')]);
  try {
    localStorage.removeItem(FLAG);
  } catch {
    /* nothing to forget */
  }
}
