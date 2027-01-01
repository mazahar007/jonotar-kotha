import staticAssets from '@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache';

type Cache = typeof staticAssets;

/**
 * Pages made at build time, read from the uploaded files (free, nothing to set up).
 *
 * Those files cannot be rewritten while the site runs. Ready-made *data* (the weather .json routes,
 * `export const revalidate = 600`) is therefore never answered from them, or visitors would get the
 * copy from the day the site was built. Next.js makes it fresh and edge-cache.ts keeps it for that long.
 *
 * The name stays the adapter's own: its deploy command looks at it to decide what to upload.
 */
const buildCache: Cache = Object.assign(Object.create(Object.getPrototypeOf(staticAssets)) as Cache, {
  name: staticAssets.name,
  get: (async (key, type) => {
    const hit = await staticAssets.get(key, type);
    return (hit?.value as { type?: string } | undefined)?.type === 'route' ? null : hit;
  }) as Cache['get'],
  set: async () => {},
  delete: async () => {},
});

export default buildCache;
