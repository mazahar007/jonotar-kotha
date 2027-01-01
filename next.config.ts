import type { NextConfig } from "next";

// Browser-side protections. A strict script CSP would break the inline bootstrap
// scripts Next.js emits, so this sets the safe ones: no framing (clickjacking),
// no MIME sniffing, HTTPS only, and only same-origin forms/base. The camera/mic stay
// off, geolocation stays on for the map and live location share.
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(self), payment=()" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
];

// First visit: the home page sends a new visitor to the 3D page (public/intro.html, built by scripts/intro/build.mjs).
// It is a redirect here, not code in the page, so the home page is not rendered for it (no server CPU) and weighs
// nothing extra for everyone else. Only a browser opening "/" itself counts: no other address, no prefetch, no service
// worker fetch, no crawler. intro=0 is the way out for browsers that keep no cookies.
const BOTS = ".*(?:[Bb]ot|BOT|[Cc]rawl|[Ss]pider|[Ss]lurp|facebookexternalhit|WhatsApp|Lighthouse|[Pp]review|Headless).*";
const INTRO_YEAR = 34560000; // 400 days, the longest browsers allow

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // set by the server, because Safari forgets cookies set by a script after seven days
      { source: "/intro", headers: [{ key: "Set-Cookie", value: `jk_intro=1; Path=/; Max-Age=${INTRO_YEAR}; SameSite=Lax` }] },
      { source: "/intro/:file", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
  async redirects() {
    return [
      {
        source: "/",
        has: [
          { type: "header", key: "sec-fetch-mode", value: "navigate" },
          { type: "header", key: "sec-fetch-dest", value: "document" },
        ],
        missing: [
          { type: "cookie", key: "jk_intro" },
          { type: "cookie", key: "jk_member" },
          { type: "cookie", key: "jk_session" },
          { type: "query", key: "intro" },
          { type: "header", key: "save-data" },
          { type: "header", key: "user-agent", value: BOTS },
        ],
        destination: "/intro",
        permanent: false,
      },
    ];
  },
  async rewrites() {
    return [{ source: "/intro", destination: "/intro.html" }];
  },
};
export default nextConfig;
