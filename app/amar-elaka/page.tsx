'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import BottomNav from '@/components/BottomNav';
import SectionHeader from '@/components/SectionHeader';
import AmarElakaPanel from '@/components/AmarElakaPanel';
import { useMember } from '@/lib/member';
import { IconUsers } from '@/components/icons';

interface Stats {
  total: number;
  by_district: { district_id: number; name: string; count: number }[];
}

export default function AmarElakaPage() {
  const { member } = useMember();
  const [stats, setStats] = useState<Stats | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (member === undefined) return;
    (async () => {
      try {
        if (!member) {
          const res = await fetch('/api/members/stats', { cache: 'no-store' });
          setStats(await res.json());
        }
      } catch {
        setFailed(true);
      }
    })();
  }, [member]);

  return (
    <>
      <main className="mx-auto w-full max-w-2xl px-4 py-6 lg:max-w-3xl">
        <SectionHeader
          gradient
          as="h1"
          icon={<IconUsers className="h-6 w-6" />}
          tileClassName="bg-emerald-500/15 text-emerald-300"
          title="আমার এলাকার মানুষ"
          subtitle="নিজ এলাকার কে কোথায় আছেন"
        />
        <p className="mt-3 text-sm text-ink-soft">
          নিবন্ধিত সদস্যদের তথ্য থেকে স্বয়ংক্রিয়ভাবে তৈরি। এলাকা = সদস্যের নিজের দেওয়া বর্তমান এলাকা (GPS নয়)।
        </p>

        {member === undefined && <p className="py-10 text-center text-sm text-ink-soft">লোড হচ্ছে...</p>}
        {failed && <p className="mt-4 rounded-2xl bg-surface border border-line p-6 text-center text-sm text-ink-soft">তথ্য লোড করা যায়নি।</p>}

        {member && <div className="mt-4"><AmarElakaPanel /></div>}

        {member === null && stats && (
          <>
            <div className="mt-4 grid grid-cols-1 gap-3">
              <div className="rounded-2xl bg-surface border border-line p-5 text-center shadow-sm">
                <p className="text-3xl font-bold text-ink">{stats.total}</p>
                <p className="mt-1 text-sm font-semibold text-ink-soft">মোট নিবন্ধিত সদস্য</p>
              </div>
            </div>
            {stats.by_district.length > 0 && (
              <section className="mt-5 rounded-2xl bg-surface border border-line p-4 shadow-sm">
                <h2 className="mb-3 font-bold text-ink">জেলাভিত্তিক সদস্য সংখ্যা</h2>
                <div className="space-y-2">
                  {stats.by_district.map((d) => (
                    <div key={d.district_id} className="flex items-center justify-between rounded-xl bg-cream px-3.5 py-2.5 text-sm">
                      <span className="font-semibold text-ink">{d.name}</span>
                      <span className="font-bold text-ink-soft">{d.count} জন</span>
                    </div>
                  ))}
                </div>
              </section>
            )}
            <Link href="/register" className="mt-5 block rounded-2xl btn-gradient p-4 text-center font-bold text-white">
              নিবন্ধন করে আপনার এলাকার মানুষ দেখুন →
            </Link>
            <p className="mt-3 text-center text-xs text-ink-soft">
              নিবন্ধন ছাড়া শুধু সার্বিক সংখ্যা দেখা যায় — কারো নাম বা ব্যক্তিগত তথ্য নয়।
            </p>
          </>
        )}
      </main>
      <BottomNav />
    </>
  );
}
