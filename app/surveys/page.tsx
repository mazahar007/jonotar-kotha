'use client';

import { ListSkeleton } from '@/components/Skeleton';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import BottomNav from '@/components/BottomNav';
import SectionHeader from '@/components/SectionHeader';
import SurveyCard from '@/components/SurveyCard';
import { IconCheck } from '@/components/icons';
import { getStoredToken, useMember } from '@/lib/member';
import type { SurveyWithState } from '@/lib/types';

export default function SurveysPage() {
  const { member } = useMember();
  const [surveys, setSurveys] = useState<SurveyWithState[] | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const token = getStoredToken();
        const res = await fetch('/api/surveys', {
          headers: token ? { 'x-member-token': token } : {},
          cache: 'no-store',
        });
        const data = await res.json();
        setSurveys(Array.isArray(data) ? data : []);
      } catch {
        setSurveys([]);
      }
    })();
  }, [member]);

  return (
    <>
      <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-4">
        <SectionHeader
          as="h1"
          icon={<IconCheck className="h-6 w-6" />}
          tileClassName="bg-violet-500/15 text-violet-300"
          title="এলাকার জরিপ"
          subtitle="আপনার নিজ এলাকার প্রশ্নে মত দিন — প্রতিটি জরিপে একজন সদস্য একবারই ভোট দিতে পারেন।"
          action={
            member === null ? (
              <Link href="/register" className="btn-gradient inline-flex min-h-11 items-center rounded-xl px-5 text-sm font-semibold">
                ভোট দিতে নিবন্ধন করুন →
              </Link>
            ) : null
          }
        />

        <div className="mt-10 space-y-8">
          {surveys === null && <ListSkeleton rows={2} />}
          {surveys !== null && surveys.length === 0 && (
            <p className="rounded-2xl bg-surface border border-line p-8 text-center text-sm text-ink-soft">এখন কোনো সক্রিয় জরিপ নেই।</p>
          )}
          {surveys?.map((s) => (
            <SurveyCard
              key={s.id}
              survey={s}
              isMember={!!member}
              onVoted={(updated) => setSurveys((prev) => prev?.map((x) => (x.id === updated.id ? updated : x)) ?? prev)}
            />
          ))}
        </div>
      </main>
      <BottomNav />
    </>
  );
}
