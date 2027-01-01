import { NextRequest } from 'next/server';
import { err, ok, okPrivate, okShared, requireAdmin } from '@/lib/api';
import { createReport, getCategories } from '@/lib/store';
import { getReports } from '@/lib/store';
import { getSessionMember } from '@/lib/member-session';
import { award } from '@/lib/points';

export const dynamic = 'force-dynamic';

/** Public: approved reports only. Admin: every report (pending/rejected too). */
export async function GET() {
  if (await requireAdmin()) return okPrivate(await getReports({ all: true }));
  return okShared(await getReports(), 30);
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const title = String(body.title || '').trim();
  const description = String(body.description || '').trim();
  if (!title || !description) return err('শিরোনাম ও বর্ণনা আবশ্যক');
  const cats = await getCategories();
  const match = cats.find((c) => c.name === body.category);
  const numOrNull = (v: unknown) => {
    const n = Number(v);
    return v != null && v !== '' && !Number.isNaN(n) ? n : null;
  };
  const member = await getSessionMember();
  try {
    const row = await createReport({
      member_id: member ? member.id : null,
      title,
      description,
      category: String(body.category || ''),
      category_id: match ? match.id : null,
      location_name: String(body.location_name || ''),
      is_anonymous: Boolean(body.is_anonymous),
      evidence_url: body.evidence_url ? String(body.evidence_url) : null,
      division_id: numOrNull(body.division_id),
      district_id: numOrNull(body.district_id),
      upazila_id: numOrNull(body.upazila_id),
      thana_id: numOrNull(body.thana_id),
      union_id: numOrNull(body.union_id),
      media_urls: Array.isArray(body.media_urls)
        ? body.media_urls.filter((u: unknown) => typeof u === 'string').slice(0, 4)
        : [],
    });
    // Phase 15: লগ-ইন করা সদস্যের রিপোর্ট পোস্টে +১ পয়েন্ট (সেশন না থাকলে চুপচাপ বাদ)।
    const bonus = member
      ? await award(member.id, 'report_post', { refType: 'report', refId: `report:${row.id}` })
      : { newBadges: [] as string[] };
    // `awaiting_approval`: the site shows it only after an admin approves.
    return ok({ ...row, newBadges: bonus.newBadges, awaiting_approval: row.moderation === 'pending', is_member: !!member }, 201);
  } catch {
    return err('রিপোর্ট সংরক্ষণ করা যায়নি');
  }
}

