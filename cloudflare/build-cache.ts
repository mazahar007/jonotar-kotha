import staticAssets from '@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache';

type Cache = typeof staticAssets;

/**
 * Pages made at build time, read from the uploaded files (free, nothing to set up).
 *
 * Those files cannot be rewritten while the site runs. So anything that must be refreshed
 * (`export const revalidate = 600`) is never answered from them, or visitors would get the copy from
 * the day the site was built. Next.js makes it fresh and cloudflare/worker.ts keeps it for that long.
 */
const buildCache: Cache = Object.assign(Object.create(Object.getPrototypeOf(staticAssets)) as Cache, {
  name: 'jk-build-cache',
  get: (async (key, type) => {
    const hit = await staticAssets.get(key, type);
    const revalidate = (hit?.value as { revalidate?: number | false } | undefined)?.revalidate;
    return typeof revalidate === 'number' && revalidate > 0 ? null : hit;
  }) as Cache['get'],
  set: async () => {},
  delete: async () => {},
});

export default buildCache;
