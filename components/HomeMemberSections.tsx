'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getStoredToken, useMember } from '@/lib/member';
import type { AmarElakaData, SurveyWithState } from '@/lib/types';
import SurveyCard from './SurveyCard';
import SampleSectionHead from './SampleSectionHead';
import { IconChevronRight, IconUsers } from './icons';

/**
 * Phase 3 home sections: "আমার এলাকার মানুষ" summary card (registered members
 * only) + the survey section (now a standalone full-bleed block, Phase 21x).
 * Rendered inside the home feed's main column; fetches are client-side
 * so the server-rendered feed is unchanged.
 * Phase 21s: survey section header follows the sample's section style
 * (badge pill + big gradient headline + subtext) per user request.
 */
function SurveySectionHead() {
  return (
    <div className="text-center">
      <span className="inline-flex items-center rounded-full bg-violet-500/15 px-3 py-1 text-xs font-bold text-violet-300">
        জরিপ
      </span>
      <h2 className="mt-3 text-4xl font-extrabold leading-tight text-ink md:text-5xl">
        আপনার এলাকার
        <br />
        <span className="text-gradient">জরিপে মত দিন</span>
      </h2>
      <p className="mx-auto mt-3 max-w-2xl text-base leading-relaxed text-ink-soft">
        চলমান জরিপে ভোট দিন — আপনার মতামতই এলাকার উন্নয়নে ভূমিকা রাখে
      </p>
    </div>
  );
}
/**
 * Phase 3 home sections: "আমার এলাকার মানুষ" summary card (registered members
 * only). Rendered inside the home feed's main column; fetches are client-side
 * so the server-rendered feed is unchanged.
 */
export default function HomeMemberSections() {
  const { member } = useMember();
  const [elaka, setElaka] = useState<AmarElakaData | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const token = getStoredToken();
        if (!token) return;
        const headers: Record<string, string> = { 'x-member-token': token };
        const r2 = await fetch('/api/members/amar-elaka', { headers, cache: 'no-store' });
        if (r2.ok) setElaka(await r2.json());
      } catch {
        /* sections are optional — never break the feed */
      }
    })();
  }, [member]);

  return (
    <>
      {member && elaka && (
        <section className="space-y-3">
          <SampleSectionHead
            badge="সদস্য"
            color="teal"
            title="আমার এলাকার"
            gradient="মানুষ"
            subtext="নিজ এলাকার কে কোথায় আছেন"
          />
          <Link
            href="/amar-elaka"
            className="flex items-center gap-3 rounded-2xl bg-surface border border-line p-4 shadow-[0_2px_12px_rgba(0,0,0,0.05)]"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-300">
              <IconUsers className="h-6 w-6" />
            </span>
            <span className="flex-1">
              <span className="block font-bold text-ink">আমার এলাকার মানুষ</span>
              <span className="block text-xs text-ink-soft">
                {elaka.area_label} — মোট {elaka.total} জন সদস্য, {elaka.away} জন অন্য এলাকায় আছেন
              </span>
            </span>
            <IconChevronRight className="h-5 w-5 text-ink-soft" />
          </Link>
        </section>
      )}
    </>
  );
}

/**
 * Phase 21x — the survey section as a STANDALONE full-bleed home section
 * (user: "এটা পুরো স্ক্রিন জুড়ে হবে। একটা সেকশন।"). Rendered at page level
 * in app/page.tsx inside a .section-fullbleed wrapper, NOT inside the feed's
 * constrained main column.
 */
export function HomeSurveySection() {
  const { member } = useMember();
  const [survey, setSurvey] = useState<SurveyWithState | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const token = getStoredToken();
        const headers: Record<string, string> = token ? { 'x-member-token': token } : {};
        const res = await fetch('/api/surveys', { headers, cache: 'no-store' });
        const data = await res.json();
        if (Array.isArray(data)) {
          setSurvey(data.find((s: SurveyWithState) => s.status === 'active') ?? null);
        }
      } catch {
        /* sections are optional — never break the feed */
      } finally {
        setLoaded(true);
      }
    })();
  }, [member]);

  return (
    <>
      {survey && (
        <section className="space-y-[30px]">
          <SurveySectionHead />
          <SurveyCard
            survey={survey}
            isMember={!!member}
            onVoted={(updated) => setSurvey(updated)}
          />
        </section>
      )}

      {/* No active survey (for guests AND logged-in members): a friendly empty
          state instead of an empty screen. */}
      {loaded && member !== undefined && !survey && (
        <section className="space-y-[30px]" data-testid="survey-empty">
          <SurveySectionHead />
          <div className="mx-auto grid max-w-4xl items-center gap-6 rounded-3xl border border-line bg-surface p-6 sm:p-8 md:grid-cols-[auto_1fr_auto]">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-300 md:mx-0">
              <IconUsers className="h-8 w-8" />
            </span>
            <div className="text-center md:text-left">
              <p className="text-lg font-bold text-ink">এই মুহূর্তে কোনো চলমান জরিপ নেই</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                {member
                  ? 'নতুন জরিপ এলেই এখানে দেখাবে। আপনার এলাকা ঠিক করে রাখলে শুধু আপনার এলাকার জরিপগুলোও পাবেন।'
                  : 'নতুন জরিপ এলেই এখানে দেখাবে। ভোট দিতে সদস্য হতে হয় — এক মিনিটেই নিবন্ধন।'}
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row md:flex-col">
              {member ? (
                <Link href="/dashboard?tab=area" className="btn-gradient inline-flex min-h-11 items-center justify-center rounded-xl px-5 text-sm font-semibold text-white">
                  আমার এলাকা ঠিক করুন
                </Link>
              ) : (
                <Link href="/register?returnTo=/dashboard" className="btn-gradient inline-flex min-h-11 items-center justify-center rounded-xl px-5 text-sm font-semibold text-white">
                  সদস্য হোন
                </Link>
              )}
              <Link href="/surveys" className="inline-flex min-h-11 items-center justify-center gap-1 rounded-xl border border-line px-5 text-sm font-semibold text-ink-soft transition hover:bg-overlay hover:text-ink">
                সব জরিপ <IconChevronRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
