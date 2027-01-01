/**
 * Public data that many pages need, kept for a few seconds in Cloudflare's cache so that each page does not
 * read it from the database again. On Vercel or locally (no such cache) it simply loads.
 * Only for data that is the same for everyone: never pass anything about one person through here.
 */
export async function sharedData<T>(name: string, seconds: number, load: () => Promise<T>): Promise<T> {
  const store = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  if (!store) return load();
  const key = `https://shared-data.internal/${name}`;
  const hit = await store.match(key).catch(() => undefined);
  if (hit) return (await hit.json()) as T;
  const data = await load();
  await store.put(key, Response.json(data, { headers: { 'Cache-Control': `public, max-age=${seconds}` } })).catch(() => undefined);
  return data;
}
