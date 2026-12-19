'use client';

import { useSectionHead } from './SectionHeadContext';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getStoredToken, useMember } from '@/lib/member';
import type { AmarElakaData, SurveyWithState } from '@/lib/types';
import SurveyCard from './SurveyCard';
import SampleSectionHead from './SampleSectionHead';
import { IconChevronRight, IconUsers } from './icons';
import HomeSection from './HomeSection';
import { bnNum } from '@/lib/time';

/**
 * Phase 3 home sections: "আমার এলাকার মানুষ" summary card (registered members
 * only) + the survey section (now a standalone full-bleed block, Phase 21x).
 * Rendered inside the home feed's main column; fetches are client-side
 * so the server-rendered feed is unchanged.
 * Phase 21s: survey section header follows the sample's section style
 * (badge pill + big gradient headline + subtext) per user request.
 */
const SURVEY_BADGE: Record<string, string> = {
  violet: 'bg-violet-500/15 text-violet-300',
  emerald: 'bg-emerald-500/15 text-emerald-300',
  amber: 'bg-amber-500/15 text-amber-300',
  teal: 'bg-teal-500/15 text-teal-300',
  red: 'bg-red-500/15 text-red-300',
};
function SurveySectionHead() {
  const o = useSectionHead();
  const h = o ?? { badge: 'জরিপ', title: 'আপনার এলাকার', gradient: 'জরিপে মত দিন', subtext: 'চলমান জরিপে ভোট দিন — আপনার মতামতই এলাকার উন্নয়নে ভূমিকা রাখে', stacked: true, color: 'violet' };
  return (
    <div className="text-center">
      <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${SURVEY_BADGE[h.color] ?? SURVEY_BADGE.violet}`}>
        {h.badge}
      </span>
      <h2 className="mt-3 text-4xl font-extrabold leading-tight text-ink md:text-5xl">
        {h.title}
        {h.stacked ? <br /> : ' '}
        <span className="text-gradient">{h.gradient}</span>
      </h2>
      {h.subtext && <p className="mx-auto mt-3 max-w-2xl text-base leading-relaxed text-ink-soft">{h.subtext}</p>}
    </div>
  );
}
/**
 * Phase 3 home sections: "আমার এলাকার মানুষ" summary card (registered members
 * only). Rendered inside the home feed's main column; fetches are client-side
 * so the server-rendered feed is unchanged.
 */
export default function HomeMemberSections({ look }: { look?: { band: boolean; tone: 'brand' | 'violet' | 'teal'; orb: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'mid-left' } }) {
  const head = useSectionHead();
  const { member } = useMember();
  const [elaka, setElaka] = useState<AmarElakaData | null>(null);

  const memberId = member?.id;
  useEffect(() => {
    if (!memberId) {
      setElaka(null);
      return;
    }
    let alive = true;
    (async () => {
      try {
        const token = getStoredToken();
        const headers: Record<string, string> = token ? { 'x-member-token': token } : {};
        const r2 = await fetch('/api/members/amar-elaka', { headers, cache: 'no-store' });
        if (alive && r2.ok) setElaka(await r2.json());
      } catch {
        /* sections are optional — never break the feed */
      }
    })();
    return () => {
      alive = false;
    };
  }, [memberId]);

  if (!member || !elaka) return null;
  return (
    <HomeSection orb={look?.orb ?? 'bottom-left'} tone={look?.tone ?? 'teal'} band={look?.band ?? false}>
      <section className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-16" data-testid="home-amar-elaka">
        <SampleSectionHead
          badge="সদস্য"
          color="teal"
          title="আমার এলাকার"
          gradient="মানুষ"
          subtext={(head?.subtext ?? '{এলাকা} — নিজ এলাকার কে এলাকায় আছেন, কে বাইরে। শুধু যারা “দেখান” চালু রেখেছেন তাদের নাম দেখায়।').replace('{এলাকা}', elaka.area_label || 'আপনার এলাকা')}
          size="page"
          stacked
        />
        <div className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
          <div className="grid grid-cols-3 gap-3">
            {[
              { n: elaka.total, label: 'মোট সদস্য', tone: 'text-ink' },
              { n: elaka.at_home, label: 'নিজ এলাকায়', tone: 'text-emerald-300' },
              { n: elaka.away, label: 'অন্য এলাকায়', tone: 'text-brand' },
            ].map((x) => (
              <div key={x.label} className="rounded-2xl bg-overlay p-4 text-center">
                <p className={`text-2xl font-bold ${x.tone}`}>{bnNum(x.n)}</p>
                <p className="mt-1 text-xs text-ink-soft">{x.label}</p>
              </div>
            ))}
          </div>
          {elaka.near_me.length > 0 && (
            <div className="mt-5">
              <p className="mb-2 text-xs font-semibold text-ink-soft">আপনার আশেপাশে আছেন</p>
              <div className="flex -space-x-2">
                {elaka.near_me.slice(0, 6).map((p) => (
                  <span key={p.id} title={p.name} className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[color:var(--color-surface)] bg-emerald-500/20 text-sm font-bold text-emerald-300">
                    {p.name.charAt(0)}
                  </span>
                ))}
              </div>
            </div>
          )}
          <Link href="/dashboard?tab=people" className="mt-5 flex min-h-12 items-center justify-center gap-2 rounded-xl btn-gradient text-sm font-bold text-white">
            <IconUsers className="h-5 w-5" /> সবাইকে দেখুন <IconChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </HomeSection>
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
          {/* Guests already get this link inside the card; members only see results. */}
          {member && (
          <div className="text-center">
            <Link
              href="/surveys"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line bg-surface px-5 text-sm font-semibold text-ink transition hover:border-line-strong hover:bg-overlay"
            >
              সব জরিপ দেখুন <IconChevronRight className="h-4 w-4" />
            </Link>
          </div>
          )}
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
