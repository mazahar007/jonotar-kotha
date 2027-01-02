import { defineCloudflareConfig } from '@opennextjs/cloudflare';
import buildCache from './cloudflare/build-cache';

/** Turns the Next.js build into a Cloudflare Worker (npm run cf:build). Vercel does not use this. */
export default defineCloudflareConfig({
  incrementalCache: () => buildCache,
  // Ready-made pages are answered before the Next.js server starts, which saves CPU time.
  enableCacheInterception: true,
});
