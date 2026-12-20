'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import BottomNav from '@/components/BottomNav';
import SectionHeader from '@/components/SectionHeader';
import { useMember } from '@/lib/member';
import { SOCIAL_CATEGORIES, type SocialCategory, type SocialPost } from '@/lib/social';
import { bnNum } from '@/lib/time';
import DistrictPicker, { type DistrictValue } from './DistrictPicker';
import { IconMegaphone, IconX } from './icons';
import SocialLightbox from './SocialLightbox';
import SocialPostCard from './SocialPostCard';
import SocialSubmitForm from './SocialSubmitForm';

const WINDOWS = [
  { h: 1, label: '১ ঘণ্টা' },
  { h: 4, label: '৪ ঘণ্টা' },
  { h: 12, label: '১২ ঘণ্টা' },
  { h: 24, label: '২৪ ঘণ্টা' },
  { h: 72, label: '৩ দিন' },
  { h: 168, label: '৭ দিন' },
];
const REFRESH_MS = 60_000;

/**
 * Phase 30 — /social: সোশ্যাল মিডিয়ার গুরুত্বপূর্ণ ও ভাইরাল পোস্ট, category-
 * and district-wise. Refreshes itself every minute; time window, বিভাগ/জেলা
 * and category filters; tap a card for the full screenshot. Logged-in
 * members can send a post for admin approval.
 */
export default function SocialFeedClient() {
  const params = useSearchParams();
  const initialCat = params.get('category') as SocialCategory | null;
  const [hours, setHours] = useState(12);
  const [area, setArea] = useState<DistrictValue>({ division_id: null, district_id: null });
  const [category, setCategory] = useState<SocialCategory | null>(
    initialCat && SOCIAL_CATEGORIES.some((c) => c.key === initialCat) ? initialCat : null
  );
  const [posts, setPosts] = useState<SocialPost[] | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [, tick] = useState(0);
  const [open, setOpen] = useState<SocialPost | null>(null);
  const [showForm, setShowForm] = useState(false);
  // Show posts a page at a time (the full list made a very long page).
  const PAGE = 12;
  const [visible, setVisible] = useState(PAGE);
  useEffect(() => setVisible(PAGE), [hours, area.division_id, area.district_id, category]);
  const { member } = useMember();

  const load = useCallback(async () => {
    const q = new URLSearchParams({ hours: String(hours), limit: '100' });
    if (area.division_id) q.set('division_id', String(area.division_id));
    if (area.district_id) q.set('district_id', String(area.district_id));
    try {
      const res = await fetch(`/api/social-posts?${q}`, { cache: 'no-store' });
      const d = await res.json();
      setPosts(Array.isArray(d) ? d : []);
      setUpdatedAt(Date.now());
    } catch {
      setPosts((p) => p ?? []);
    }
  }, [hours, area]);

  useEffect(() => {
    setPosts(null);
    load();
    const t = window.setInterval(() => document.visibilityState === 'visible' && load(), REFRESH_MS);
    return () => window.clearInterval(t);
  }, [load]);

  // re-render the "শেষ আপডেট" label every 15s
  useEffect(() => {
    const t = window.setInterval(() => tick((n) => n + 1), 15_000);
    return () => window.clearInterval(t);
  }, []);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of posts ?? []) m.set(p.category, (m.get(p.category) ?? 0) + 1);
    return m;
  }, [posts]);

  const shown = useMemo(() => {
    const list = (posts ?? []).filter((p) => (category ? p.category === category : true));
    // important & viral first within the window, then newest
    return [...list].sort(
      (a, b) =>
        Number(b.is_important) - Number(a.is_important) ||
        Number(b.is_viral) - Number(a.is_viral) ||
        new Date(b.posted_at).getTime() - new Date(a.posted_at).getTime()
    );
  }, [posts, category]);

  const agoSec = updatedAt ? Math.max(0, Math.round((Date.now() - updatedAt) / 1000)) : null;
  const chip = (active: boolean) =>
    `flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition ${
      active ? 'btn-gradient border-transparent' : 'border-line bg-overlay text-ink-soft hover:border-line-strong hover:text-ink'
    }`;

  return (
    <>
      <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-4">
        <SectionHeader
          as="h1"
          icon={<IconMegaphone className="h-6 w-6" />}
          tileClassName="bg-blue-500/15 text-blue-300"
          title="সোশ্যাল মিডিয়া লাইভ পোস্ট"
          subtitle="ট্রেন আপডেট, তথ্য জানতে চাওয়া, রক্তের প্রয়োজন — এলাকার ফেসবুক গ্রুপ ও পেজের গুরুত্বপূর্ণ আর ভাইরাল পোস্টগুলো এক জায়গায়।"
          action={
            member ? (
              <button type="button" onClick={() => setShowForm(true)} className="btn-gradient inline-flex min-h-11 items-center rounded-xl px-5 text-sm font-semibold">
                + পোস্ট পাঠান
              </button>
            ) : member === null ? (
              <Link href="/register?returnTo=/social" className="inline-flex min-h-11 items-center rounded-xl border border-line-strong px-5 text-sm font-semibold text-ink transition hover:bg-overlay">
                পোস্ট পাঠাতে লগইন করুন
              </Link>
            ) : null
          }
        />

        {/* filters */}
        <div className="mt-8 space-y-4 rounded-3xl border border-line bg-surface p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="সময়">
              <span className="mr-1 text-sm font-semibold text-ink-soft">সর্বশেষ</span>
              {WINDOWS.map((w) => (
                <button key={w.h} type="button" onClick={() => setHours(w.h)} aria-pressed={hours === w.h} aria-label={`সর্বশেষ ${w.label}`} className={chip(hours === w.h)}>
                  {w.label}
                </button>
              ))}
            </div>
            <div className="w-full lg:w-[420px]">
              <DistrictPicker value={area} onChange={setArea} allLabel={{ division: 'সব বিভাগ', district: 'সব জেলা' }} />
            </div>
          </div>
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5" role="group" aria-label="ক্যাটাগরি">
            <button type="button" onClick={() => setCategory(null)} aria-pressed={category === null} className={chip(category === null)}>
              সব · {bnNum(posts?.length ?? 0)}
            </button>
            {SOCIAL_CATEGORIES.map((c) => (
              <button key={c.key} type="button" onClick={() => setCategory(c.key)} aria-pressed={category === c.key} className={chip(category === c.key)}>
                <span aria-hidden>{c.emoji}</span>
                {c.label}
                <span className="opacity-70">· {bnNum(counts.get(c.key) ?? 0)}</span>
              </button>
            ))}
          </div>
        </div>

        {/* live status */}
        <div className="mt-6 flex items-center justify-between gap-3 text-sm text-ink-soft">
          <span className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-70" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
            </span>
            লাইভ — প্রতি মিনিটে নিজে থেকে আপডেট হয়
          </span>
          {agoSec != null && <span className="text-xs">শেষ আপডেট: {agoSec < 10 ? 'এইমাত্র' : `${bnNum(agoSec)} সেকেন্ড আগে`}</span>}
        </div>

        {/* feed */}
        <div className="mt-5">
          {posts === null ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="h-96 animate-pulse rounded-3xl border border-line bg-surface" />
              ))}
            </div>
          ) : shown.length === 0 ? (
            <div className="rounded-3xl border border-line bg-surface p-10 text-center">
              <p className="text-lg font-semibold text-ink">এই সময়ে কোনো পোস্ট নেই</p>
              <p className="mt-1 text-sm text-ink-soft">সময়সীমা বাড়িয়ে দেখুন অথবা অন্য জেলা/ক্যাটাগরি বেছে নিন।</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3" data-testid="social-grid">
                {shown.slice(0, visible).map((p) => (
                  <SocialPostCard key={p.id} post={p} onOpen={setOpen} />
                ))}
              </div>
              {shown.length > visible && (
                <div className="mt-8 text-center">
                  <button
                    type="button"
                    onClick={() => setVisible((v) => v + PAGE)}
                    className="inline-flex min-h-12 items-center rounded-2xl border border-line bg-surface px-6 text-sm font-semibold text-ink transition hover:border-line-strong hover:bg-overlay"
                  >
                    আরও দেখুন ({bnNum(shown.length - visible)}টি বাকি)
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <SocialLightbox post={open} onClose={() => setOpen(null)} />

      {showForm && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="পোস্ট পাঠান" onClick={() => setShowForm(false)}>
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-line bg-surface p-5 sm:rounded-3xl sm:p-6" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-ink">সোশ্যাল পোস্ট পাঠান</h2>
                <p className="text-sm text-ink-soft">অ্যাডমিন যাচাই করার পর সবাই দেখতে পাবে।</p>
              </div>
              <button type="button" onClick={() => setShowForm(false)} aria-label="বন্ধ করুন" className="flex h-10 w-10 items-center justify-center rounded-full bg-overlay text-ink">
                <IconX className="h-5 w-5" />
              </button>
            </div>
            <SocialSubmitForm onCancel={() => setShowForm(false)} />
          </div>
        </div>
      )}
      <BottomNav />
    </>
  );
}
