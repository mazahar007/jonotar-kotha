'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { LIVE_WINDOW_HOURS, SOCIAL_CATEGORIES, type SocialPost } from '@/lib/social';
import { bnNum } from '@/lib/time';
import { IconChevronRight } from './icons';
import SampleSectionHead from './SampleSectionHead';
import SocialLightbox from './SocialLightbox';
import SocialPostCard from './SocialPostCard';

const REFRESH_MS = 60_000;

/**
 * Phase 30 — home "সোশ্যাল মিডিয়া লাইভ" section: posts from the last 12 hours
 * (important/viral first), four cards on desktop so the section stays one
 * screen, quick category links into /social, refreshes every minute.
 */
export default function HomeSocialSection() {
  const [posts, setPosts] = useState<SocialPost[] | null>(null);
  const [open, setOpen] = useState<SocialPost | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch(`/api/social-posts?hours=${LIVE_WINDOW_HOURS}&limit=40`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : []))
        .then((d) => alive && setPosts(Array.isArray(d) ? d : []))
        .catch(() => alive && setPosts((p) => p ?? []));
    load();
    const t = window.setInterval(() => document.visibilityState === 'visible' && load(), REFRESH_MS);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, []);

  const ranked = [...(posts ?? [])].sort(
    (a, b) =>
      Number(b.is_important) - Number(a.is_important) ||
      Number(b.is_viral) - Number(a.is_viral) ||
      new Date(b.posted_at).getTime() - new Date(a.posted_at).getTime()
  );
  const top = ranked.slice(0, 6); // 3 columns × 2 rows on desktop
  const cats = SOCIAL_CATEGORIES.filter((c) => (posts ?? []).some((p) => p.category === c.key)).slice(0, 6);

  return (
    <section className="space-y-8">
      <SampleSectionHead
        badge="সোশ্যাল লাইভ"
        color="teal"
        title="সোশ্যাল মিডিয়া"
        gradient="থেকে"
        subtext="এলাকার ফেসবুক গ্রুপ ও পেজের গুরুত্বপূর্ণ আর ভাইরাল পোস্ট — ট্রেন আপডেট থেকে রক্তের প্রয়োজন পর্যন্ত।"
        size="page"
        stacked
        split
        action={
          <Link
            href="/social"
            className="group inline-flex min-h-11 items-center gap-x-1.5 rounded-xl border border-line-strong px-5 text-sm font-semibold text-ink transition-all duration-300 hover:bg-overlay"
          >
            সব পোস্ট দেখুন{posts && posts.length > 0 ? ` (${bnNum(posts.length)})` : ''}
            <IconChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 inline-flex items-center gap-2 text-sm text-ink-soft">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-70" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </span>
          লাইভ
        </span>
        {cats.map((c) => (
          <Link
            key={c.key}
            href={`/social?category=${c.key}`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-overlay px-3 text-xs font-semibold text-ink-soft transition hover:border-line-strong hover:text-ink"
          >
            <span aria-hidden>{c.emoji}</span>
            {c.label}
          </Link>
        ))}
      </div>

      {posts === null ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-72 animate-pulse rounded-3xl border border-line bg-surface" />
          ))}
        </div>
      ) : top.length === 0 ? (
        <div className="rounded-3xl border border-line bg-surface p-10 text-center">
          <p className="text-lg font-semibold text-ink">গত ১২ ঘণ্টায় নতুন কোনো পোস্ট নেই</p>
          <Link href="/social" className="mt-2 inline-block text-sm font-semibold text-brand">
            আগের পোস্টগুলো দেখুন →
          </Link>
        </div>
      ) : (
        /* Phones: one swipeable row (the stacked list made this section very
           long); sm+: the grid. */
        <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3" data-testid="home-social-row">
          {top.map((p) => (
            <div key={p.id} className="w-[85%] shrink-0 snap-start sm:w-auto">
              <SocialPostCard post={p} onOpen={setOpen} compact />
            </div>
          ))}
        </div>
      )}

      <SocialLightbox post={open} onClose={() => setOpen(null)} />
    </section>
  );
}
