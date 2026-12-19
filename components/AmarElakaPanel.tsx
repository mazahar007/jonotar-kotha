'use client';

import { ListSkeleton } from '@/components/Skeleton';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getStoredToken } from '@/lib/member';
import type { AmarElakaData } from '@/lib/types';
import { IconPin, IconUsers } from '@/components/icons';

/**
 * "আমার এলাকার মানুষ" for a logged-in member: their area, how many members
 * are at home / away, who is nearby and who is elsewhere. Used on
 * /amar-elaka and inside the member dashboard.
 */
export default function AmarElakaPanel({ embedded = false }: { embedded?: boolean }) {
  const [data, setData] = useState<AmarElakaData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const token = getStoredToken();
        const res = await fetch('/api/members/amar-elaka', { headers: token ? { 'x-member-token': token } : {}, cache: 'no-store' });
        if (!res.ok) throw new Error('failed');
        setData(await res.json());
      } catch {
        setFailed(true);
      }
    })();
  }, []);

  if (failed) return <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-ink-soft">তথ্য লোড করা যায়নি।</p>;
  if (!data) return <ListSkeleton />;

  return (
    <div className={embedded ? '' : ''}>
      {embedded && !data.area_label && (
        <p className="mb-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
          আপনার নিজ ও বর্তমান এলাকা দেওয়া নেই — “নিজ ও বর্তমান এলাকা” অংশে এলাকা দিলে আপনার এলাকার মানুষদের দেখতে পাবেন।
        </p>
      )}

            <div className="rounded-2xl border border-line bg-surface p-4 text-ink">
              <p className="text-xs text-ink-soft">আমার এলাকা</p>
              <p className="mt-0.5 font-bold">{data.area_label || '—'}</p>
              <p className="mt-1 text-xs text-ink-soft">
                আমি এখন: {data.my_current_breadcrumb || '—'}
                {data.i_am_away ? ' (নিজ এলাকার বাইরে)' : ' (নিজ এলাকায়)'}
              </p>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-surface border border-line p-4 text-center shadow-sm">
                <p className="text-2xl font-bold text-ink">{data.total}</p>
                <p className="mt-1 text-xs font-semibold text-ink-soft">মোট সদস্য</p>
              </div>
              <div className="rounded-2xl bg-surface border border-line p-4 text-center shadow-sm">
                <p className="text-2xl font-bold text-emerald-400">{data.at_home}</p>
                <p className="mt-1 text-xs font-semibold text-ink-soft">নিজ এলাকায় আছেন</p>
              </div>
              <div className="rounded-2xl bg-surface border border-line p-4 text-center shadow-sm">
                <p className="text-2xl font-bold text-brand">{data.away}</p>
                <p className="mt-1 text-xs font-semibold text-ink-soft">অন্য এলাকায় আছেন</p>
              </div>
            </div>

            {data.near_me.length > 0 && (
              <section className="mt-5">
                <h2 className="mb-2 flex items-center gap-2 font-bold text-ink">
                  <IconPin className="h-5 w-5 text-emerald-400" /> আমার আশেপাশে — একই এলাকায় আছেন
                </h2>
                <div className="space-y-2">
                  {data.near_me.map((p) => (
                    <div key={p.id} className="flex items-center gap-3 rounded-2xl bg-surface border border-line p-4 shadow-sm">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/15 font-bold text-emerald-300">
                        {p.name.charAt(0)}
                      </span>
                      <div>
                        <p className="text-sm font-bold text-ink">{p.name}</p>
                        <p className="text-xs text-ink-soft">এখন আছেন: {p.current_breadcrumb}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="mt-5">
              <h2 className="mb-2 flex items-center gap-2 font-bold text-ink">
                <IconUsers className="h-5 w-5 text-brand" /> অন্য এলাকায় আছেন
              </h2>
              {data.away_list.length === 0 ? (
                <p className="rounded-2xl bg-surface border border-line p-6 text-center text-sm text-ink-soft">
                  আপনার এলাকার সবাই এখন নিজ এলাকাতেই আছেন।
                </p>
              ) : (
                <div className="space-y-2">
                  {data.away_list.map((p) => (
                    <div key={p.id} className="flex items-center gap-3 rounded-2xl bg-surface border border-line p-4 shadow-sm">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cream-dark font-bold text-ink">
                        {p.name.charAt(0)}
                      </span>
                      <div>
                        <p className="text-sm font-bold text-ink">{p.name}</p>
                        <p className="text-xs text-ink-soft">এখন আছেন: {p.current_breadcrumb}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <p className="mt-3 text-xs text-ink-soft">
                শুধু যারা "দেখান" চালু রেখেছেন তাদেরই নাম দেখানো হয়। কারো ফোন নম্বর এখানে দেখানো হয় না।
              </p>
            </section>
                {!embedded && (
        <Link href="/dashboard?tab=area" className="mt-4 inline-block text-sm font-semibold text-brand">
          আমার এলাকা বদলান →
        </Link>
      )}
    </div>
  );
}
