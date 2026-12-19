import { NextRequest } from 'next/server';
import { err, ok, okCached, requireAdmin } from '@/lib/api';
import { CropError, getCropBoard, levelOf, submitCropPrice } from '@/lib/crop-prices';
import { getSessionMemberRow } from '@/lib/member-session';

export const dynamic = 'force-dynamic';

const CDN: Record<string, number> = { union: 30, upazila: 30, district: 60, division: 120, all: 180 };

/** Public: crop prices for an area (?union= / ?upazila= / ?district= / ?division=, none = whole country). */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const n = (k: string) => {
    const v = Number(sp.get(k));
    return Number.isInteger(v) && v > 0 ? v : null;
  };
  const { level, area } = levelOf({ division: n('division'), district: n('district'), upazila: n('upazila'), union: n('union') });
  try {
    const board = await getCropBoard(level, area, !!sp.get('fresh'));
    return sp.get('fresh') ? ok(board) : okCached(board, CDN[level], 1800);
  } catch (e) {
    return err(e instanceof CropError ? e.message : 'দাম আনা যায়নি', 500);
  }
}

/** A logged-in active member (or the admin) reports today's farm-gate price at their union. */
export async function POST(req: NextRequest) {
  // the admin panel says so explicitly; on the site the member login wins
  const asAdmin = req.headers.get('x-as-admin') === '1' && (await requireAdmin());
  const member = asAdmin ? null : await getSessionMemberRow();
  const admin = asAdmin || (!member && (await requireAdmin()));
  if (!admin && !member) return err('দাম জানাতে লগইন করুন (অ্যাকাউন্ট সক্রিয় থাকতে হবে)', 401);
  const b = await req.json().catch(() => ({}));
  try {
    await submitCropPrice({ ...b, member_id: member?.id ?? null, by_admin: admin });
    return ok({ ok: true }, 201);
  } catch (e) {
    return e instanceof CropError ? err(e.message, e.status) : err('পাঠানো যায়নি', 500);
  }
}
