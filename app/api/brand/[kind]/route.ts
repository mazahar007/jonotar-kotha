import { NextRequest, NextResponse } from 'next/server';
import { DEFAULT_LOGO_DARK_SVG, DEFAULT_LOGO_SVG } from '@/lib/brand-defaults';
import { BRAND_KINDS, getBrandImage, type BrandKind } from '@/lib/settings';

export const dynamic = 'force-dynamic';

/**
 * GET /api/brand/logo | logo-dark | favicon — the image itself.
 * A custom image from the admin settings if there is one, else the built-in mark.
 * Short cache, so a change in the admin shows up within a minute.
 */
const CACHE = 'public, max-age=60, s-maxage=60, stale-while-revalidate=600';
// an SVG opened on its own page must never run scripts
const SAFE = { 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" };

export async function GET(_req: NextRequest, ctx: { params: Promise<{ kind: string }> }) {
  const { kind: k } = await ctx.params;
  const kind = BRAND_KINDS.find((x) => x === k) as BrandKind | undefined;
  if (!kind) return new NextResponse('not found', { status: 404 });

  let custom = '';
  try {
    custom = await getBrandImage(kind);
    // only a light-theme logo was uploaded: use it in the dark theme too rather than mixing it with the built-in one
    if (!custom && kind === 'logo-dark') custom = await getBrandImage('logo');
  } catch {
    /* built-in image */
  }
  if (custom.startsWith('https://')) return NextResponse.redirect(custom, { status: 302, headers: { 'Cache-Control': CACHE } });
  const m = custom.match(/^data:(image\/[a-z+.\-]+);base64,(.+)$/);
  if (m) {
    return new NextResponse(Buffer.from(m[2], 'base64'), { headers: { 'Content-Type': m[1], 'Cache-Control': CACHE, ...SAFE } });
  }
  if (kind === 'favicon') return NextResponse.redirect(new URL('/icons/favicon-48.png', _req.url), { status: 302, headers: { 'Cache-Control': CACHE } });
  return new NextResponse(kind === 'logo' ? DEFAULT_LOGO_SVG : DEFAULT_LOGO_DARK_SVG, {
    headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': CACHE, ...SAFE },
  });
}
