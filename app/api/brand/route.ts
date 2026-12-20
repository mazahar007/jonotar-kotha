import { NextRequest } from 'next/server';
import { err, ok, okCached } from '@/lib/api';
import { BRAND_KINDS, cleanBrandImage, getBrandStatus, setBrandImage, type BrandKind } from '@/lib/settings';

/**
 * Brand images (logo for light / dark theme, favicon).
 * GET /api/brand — which slots hold a custom image.
 * PUT /api/brand — { kind, image } sets it; image '' brings the built-in one back.
 * PUT is admin-only (middleware: every non-GET write outside the public allowlist).
 */
export async function GET() {
  return okCached(await getBrandStatus(), 60);
}

export async function PUT(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { kind?: string; image?: unknown };
  const kind = BRAND_KINDS.find((k) => k === body.kind) as BrandKind | undefined;
  if (!kind) return err('কোন ছবি বদলাবেন তা বোঝা যায়নি');
  const image = body.image === '' || body.image == null ? '' : cleanBrandImage(body.image);
  if (body.image && !image) return err('ছবিটি ঠিক নেই বা অনেক বড় — ছোট (≤ ২৫০KB) PNG, JPG, WebP বা SVG দিন');
  try {
    await setBrandImage(kind, image);
    return ok(await getBrandStatus());
  } catch {
    return err('সংরক্ষণ করা যায়নি');
  }
}
