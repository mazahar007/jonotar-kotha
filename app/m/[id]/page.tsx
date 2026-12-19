import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import BottomNav from '@/components/BottomNav';
import ShareProfileButton from '@/components/ShareProfileButton';
import { IconChevronRight, IconMegaphone, IconPin, IconStar } from '@/components/icons';
import { breadcrumb, getMemberRowBySlug, locationNameMaps, rowToMember } from '@/lib/members-store';
import { profilePath } from '@/lib/profile-url';
import { getMemberReports, isPublished } from '@/lib/store';
import { isProfileComplete } from '@/lib/profile-complete-server';
import { bnNum, timeAgoBn } from '@/lib/time';

export const dynamic = 'force-dynamic';

/** /m/<username> or /m/<code>; old /m/<id> links are redirected. */
async function load(slug: string) {
  const found = await getMemberRowBySlug(slug);
  if (!found) return null;
  // A banned account has no public profile.
  if (found.row.status === 'banned') return null;
  return { m: rowToMember(found.row), legacy: found.legacy };
}

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://jonotarkotha.vercel.app').replace(/\/$/, '');

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const r = await load((await params).id);
  if (!r) return { title: 'সদস্য পাওয়া যায়নি' };
  const { m } = r;
  const path = profilePath(m);
  const shortUrl = `${SITE.replace(/^https?:\/\//, '')}${path}`;
  const verified = await isProfileComplete(m, (await getMemberReports(m.id)).length);
  const about = [m.profile.occupation, verified ? '✓ ভেরিফাইড সদস্য' : 'জনতার কথা-র সদস্য', `${bnNum(m.points)} পয়েন্ট`]
    .filter(Boolean)
    .join(' · ');
  // The link itself goes into the text: Messenger/WhatsApp show only the domain.
  const desc = `${shortUrl} — ${m.profile.bio ? m.profile.bio.slice(0, 100) : about}`;
  const avatar = m.profile.avatar_url?.startsWith('https://') ? m.profile.avatar_url : null;
  const title = `${m.name} · জনতার কথা`;
  return {
    title,
    description: desc,
    alternates: { canonical: path },
    openGraph: {
      type: 'profile',
      siteName: 'জনতার কথা',
      title,
      description: desc,
      url: path,
      images: avatar ? [{ url: avatar, width: 600, height: 600, alt: m.name }] : [{ url: '/og-site.jpg', width: 1200, height: 630 }],
    },
    twitter: { card: avatar ? 'summary' : 'summary_large_image', title, description: desc, images: [avatar ?? '/og-site.jpg'] },
  };
}

/**
 * Public, shareable member profile (/m/<id>). Shows only what is safe to
 * share: photo, cover, name, occupation, bio, area (only if the member chose
 * to be visible), points/badges and their PUBLISHED, non-anonymous reports.
 * Phone and email are never shown here.
 */
export default async function MemberProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id: slug } = await params;
  const r = await load(slug);
  if (!r) notFound();
  const { m } = r;
  // Old /m/<id> links → the member's real link (username or code).
  if (r.legacy || decodeURIComponent(slug).toLowerCase() !== decodeURIComponent(slug)) permanentRedirect(profilePath(m));

  const [maps, all] = await Promise.all([locationNameMaps(), getMemberReports(m.id)]);
  // Anonymous reports must never be tied to a name in public.
  const reports = all.filter((r) => isPublished(r) && !r.is_anonymous);
  // "ভেরিফাইড সদস্য" only when the profile is 100% complete (same rule as the dashboard).
  const verified = await isProfileComplete(m, all.length);
  const area = m.is_visible ? breadcrumb(m.current.district_id ? m.current : m.home, maps) : '';
  const p = m.profile;

  return (
    <>
      <main className="mx-auto w-full max-w-4xl px-4 pb-12 pt-4">
        <section>
          <div className="relative h-40 overflow-hidden rounded-3xl sm:h-60">
            {p.cover_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.cover_url} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="h-full w-full btn-gradient">
                <div aria-hidden className="noise h-full w-full" />
              </div>
            )}
          </div>
          <div className="flex flex-col gap-3 px-4 sm:flex-row sm:items-end sm:gap-5 sm:px-6">
            <div className="relative z-10 -mt-12 w-fit shrink-0 rounded-full border-4 border-[color:var(--color-cream)] bg-cream sm:-mt-16">
              {p.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.avatar_url} alt={m.name} className="h-24 w-24 rounded-full object-cover sm:h-32 sm:w-32" />
              ) : (
                <span className="flex h-24 w-24 items-center justify-center rounded-full btn-gradient text-3xl font-bold text-white sm:h-32 sm:w-32 sm:text-4xl">
                  {m.name.charAt(0)}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1 pb-1">
              <h1 className="text-2xl font-bold text-ink sm:text-3xl">{m.name}</h1>
              <p className="mt-0.5 text-sm text-ink-soft">
                {[p.occupation, `সদস্য ${timeAgoBn(m.created_at)} থেকে`].filter(Boolean).join(' · ')}
                {verified ? (
                  <span className="ml-2 font-semibold text-emerald-500">✓ ভেরিফাইড সদস্য</span>
                ) : (
                  <span className="ml-2 font-semibold text-amber-500">ভেরিফাইড সদস্য নন</span>
                )}
              </p>
            </div>
            <div className="pb-1">
              <ShareProfileButton path={profilePath(m)} name={m.name} />
            </div>
          </div>
        </section>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-line bg-surface p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
              <IconStar className="h-4 w-4" /> পয়েন্ট
            </p>
            <p className="mt-1 text-2xl font-bold text-ink">{bnNum(m.points)}</p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
              <IconMegaphone className="h-4 w-4" /> প্রকাশিত রিপোর্ট
            </p>
            <p className="mt-1 text-2xl font-bold text-ink">{bnNum(reports.length)}</p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
              <IconPin className="h-4 w-4" /> এলাকা
            </p>
            <p className="mt-1 truncate text-sm font-bold text-ink">{area || 'গোপন রাখা'}</p>
          </div>
        </div>

        {(p.bio || p.blood_group || m.badges.length > 0) && (
          <section className="mt-4 rounded-3xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="font-bold text-ink">পরিচিতি</h2>
            {p.bio && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-soft">{p.bio}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {p.blood_group && <span className="rounded-full bg-red-500/15 px-3 py-1 text-xs font-bold text-red-300">🩸 রক্তের গ্রুপ {p.blood_group}</span>}
              {m.badges.map((b, i) => (
                <span key={i} className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-300">
                  {b}
                </span>
              ))}
            </div>
          </section>
        )}

        <section className="mt-4 rounded-3xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="font-bold text-ink">{m.name.split(/\s+/)[0]}-এর রিপোর্ট</h2>
          {reports.length === 0 ? (
            <p className="mt-3 text-sm text-ink-soft">এখনো কোনো প্রকাশিত রিপোর্ট নেই।</p>
          ) : (
            <div className="mt-3 space-y-2">
              {reports.slice(0, 20).map((r) => (
                <Link key={r.id} href={`/reports/${r.id}`} className="flex items-center gap-3 rounded-2xl border border-line p-3.5 transition hover:bg-overlay">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-ink">{r.title}</p>
                    <p className="mt-0.5 truncate text-xs text-ink-soft">
                      {[r.category, r.union_name || r.upazila_name || r.district_name, timeAgoBn(r.created_at)].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <IconChevronRight className="h-4 w-4 shrink-0 text-ink-soft" />
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>
      <BottomNav />
    </>
  );
}
