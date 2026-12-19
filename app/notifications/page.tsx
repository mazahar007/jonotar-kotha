'use client';

import { ListSkeleton } from '@/components/Skeleton';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import BottomNav from '@/components/BottomNav';
import SectionHeader from '@/components/SectionHeader';
import { IconBell, IconChevronRight } from '@/components/icons';
import { NOTIF_LAST_READ_KEY } from '@/components/NotificationBell';
import { useMember } from '@/lib/member';

interface Notif {
  id: number;
  title: string;
  body: string;
  url: string | null;
  kind: string;
  created_at: string;
  time_ago: string;
}

/**
 * Phase 8 — in-app notification center (/notifications).
 * Works WITHOUT VAPID keys: every broadcast is recorded here.
 */
export default function NotificationsPage() {
  const { member } = useMember();
  const [items, setItems] = useState<Notif[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' });
      const data = await res.json();
      setItems(Array.isArray(data.notifications) ? data.notifications : []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (member) load();
    else if (member === null) setLoading(false);
  }, [load, member]);

  function markAllRead() {
    localStorage.setItem(NOTIF_LAST_READ_KEY, new Date().toISOString());
    load();
  }

  return (
    <>
      <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-4">
        <SectionHeader
          icon={<IconBell className="h-6 w-6" />}
          tileClassName="bg-violet-500/15 text-violet-300"
          title="নোটিফিকেশন"
          subtitle="এলাকার জরুরি খবর, রোড আপডেট আর ঘোষণা — সব এখানে"
          as="h1"
          action={
            items.length > 0 ? (
              <button
                onClick={markAllRead}
                className="flex min-h-11 shrink-0 items-center rounded-full bg-surface px-4 text-xs font-bold text-ink-soft shadow-sm"
              >
                সব পড়া হয়েছে
              </button>
            ) : undefined
          }
        />

        {member === null ? (
          <div className="mt-6 rounded-2xl border border-dashed border-line bg-surface p-8 text-center" data-testid="notif-login">
            <p className="text-3xl" aria-hidden>🔔</p>
            <p className="mt-2 font-bold text-ink">নোটিফিকেশন দেখতে লগইন করুন</p>
            <p className="mt-1 text-sm text-ink-soft">আপনার এলাকার খবর, উত্তর, বার্তা আর আবেদনের আপডেট লগইন করলে এখানে আসবে।</p>
            <Link href="/signin?returnTo=/notifications" className="btn-gradient mt-4 inline-flex min-h-11 items-center rounded-xl px-6 text-sm font-bold text-white">
              লগইন করুন
            </Link>
          </div>
        ) : loading || member === undefined ? (
          <ListSkeleton rows={4} />
        ) : items.length === 0 ? (
          <p className="mt-6 rounded-2xl bg-surface border border-line p-8 text-center text-sm text-ink-soft">
            এখনো কোনো নোটিফিকেশন নেই।
          </p>
        ) : (
          <ul className="mt-6 space-y-3">
            {items.map((n) => {
              const card = (
                <span className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-300">
                    <IconBell className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-ink">{n.title}</span>
                    <span className="mt-0.5 block text-sm leading-snug text-ink-soft">{n.body}</span>
                    <span className="mt-1 block text-xs text-ink-soft">{n.time_ago}</span>
                  </span>
                  {n.url && <IconChevronRight className="h-5 w-5 shrink-0 self-center text-ink-soft" />}
                </span>
              );
              return (
                <li key={n.id} className="rounded-2xl bg-surface border border-line p-4 shadow-sm">
                  {n.url ? (
                    <Link href={n.url} className="block min-h-11">
                      {card}
                    </Link>
                  ) : (
                    card
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <p className="mt-8 text-center text-xs text-ink-soft">জনতার কথা · ময়মনসিংহ</p>
      </main>
      <BottomNav />
    </>
  );
}
