'use client';

import { ListSkeleton } from '@/components/Skeleton';
import { bnNum } from '@/lib/time';

import { useEffect, useState } from 'react';
import SectionHeader from './SectionHeader';
import { IconCheck, IconStar } from './icons';
import { updateMe, type MemberSelfPayload } from '@/lib/member';

interface LedgerRow {
  id: number;
  delta: number;
  reason: string;
  created_at: string;
}

/**
 * Phase 15 — প্রোফাইলে পয়েন্ট সেকশন: মোট পয়েন্ট, ব্যাজ শেলফ, এবং দুটি
 * আলাদা তালিকা — "➕ অর্জিত পয়েন্ট" ও "➖ কাটা পয়েন্ট" (ব্যবহারকারীর
 * নির্দেশমতো আলাদা)। সাথে লিডারবোর্ড opt-in টগল।
 */
export default function ProfilePoints({
  member,
  onMemberChange,
}: {
  member: MemberSelfPayload;
  onMemberChange: (m: MemberSelfPayload) => void;
}) {
  const [points, setPoints] = useState(member.points ?? 0);
  const [badges, setBadges] = useState<string[]>(member.badges ?? []);
  const [earned, setEarned] = useState<LedgerRow[]>([]);
  const [spent, setSpent] = useState<LedgerRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const res = await fetch('/api/members/me/points', { cache: 'no-store' });
        if (res.ok && live) {
          const d = await res.json();
          setPoints(typeof d.points === 'number' ? d.points : 0);
          setBadges(Array.isArray(d.badges) ? d.badges : []);
          const rows: LedgerRow[] = Array.isArray(d.ledger) ? d.ledger : [];
          setEarned(rows.filter((r) => r.delta > 0));
          setSpent(rows.filter((r) => r.delta < 0));
        }
      } catch {
        /* stay silent */
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  async function toggleLeaderboard() {
    try {
      const updated = await updateMe({ show_on_leaderboard: !member.show_on_leaderboard });
      onMemberChange(updated);
    } catch {
      /* ignore */
    }
  }

  const fmtDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' });
    } catch {
      return '';
    }
  };

  return (
    <section className="mt-4 rounded-3xl bg-surface border border-line p-5 shadow-sm">
      <SectionHeader
        icon={<IconStar className="h-6 w-6" />}
        tileClassName="bg-amber-500/15 text-amber-400"
        title="আমার পয়েন্ট"
        subtitle="কাজ করুন, পয়েন্ট ও ব্যাজ জিতুন"
      />

      {/* Total + badge shelf */}
      <div className="mt-4 flex items-center gap-4 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 p-4 text-white shadow-md shadow-amber-900/10">
        <span className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-white/20 ring-1 ring-white/30">
          <span className="text-2xl font-bold leading-none">{bnNum(points)}</span>
          <span className="mt-0.5 text-[10px] font-semibold">পয়েন্ট</span>
        </span>
        <div className="min-w-0">
          <p className="text-base font-bold">মোট {bnNum(points)} পয়েন্ট</p>
          <p className="text-xs leading-relaxed text-white/90">
            রিপোর্ট, মন্তব্য, লাইক, ভেরিফাই, রেটিং, রোড আপডেট ও জরিপে ভোটে প্রতিটিতে +১
          </p>
        </div>
      </div>

      {badges.length > 0 && (
        <div className="mt-3">
          <p className="text-xs font-bold text-ink-soft">আমার ব্যাজ</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {badges.map((b, i) => (
              <span
                key={`${b}-${i}`}
                className="rounded-full bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-300"
              >
                {b}
              </span>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <ListSkeleton rows={2} />
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {/* ➕ অর্জিত পয়েন্ট */}
          <div className="rounded-2xl bg-emerald-500/10 p-4">
            <p className="text-sm font-bold text-emerald-300">➕ অর্জিত পয়েন্ট</p>
            {earned.length === 0 ? (
              <p className="mt-2 text-xs text-ink-soft">এখনো কোনো পয়েন্ট অর্জন হয়নি</p>
            ) : (
              <ul className="mt-2 max-h-56 space-y-1.5 overflow-y-auto">
                {earned.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="min-w-0 truncate text-ink">
                      {r.reason}
                      <span className="ml-1 text-ink-soft">· {fmtDate(r.created_at)}</span>
                    </span>
                    <span className="shrink-0 font-bold text-emerald-300">+{r.delta}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {/* ➖ কাটা পয়েন্ট */}
          <div className="rounded-2xl bg-rose-500/10 p-4">
            <p className="text-sm font-bold text-rose-300">➖ কাটা পয়েন্ট</p>
            {spent.length === 0 ? (
              <p className="mt-2 text-xs text-ink-soft">কোনো পয়েন্ট কাটা যায়নি</p>
            ) : (
              <ul className="mt-2 max-h-56 space-y-1.5 overflow-y-auto">
                {spent.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="min-w-0 truncate text-ink">
                      {r.reason}
                      <span className="ml-1 text-ink-soft">· {fmtDate(r.created_at)}</span>
                    </span>
                    <span className="shrink-0 font-bold text-rose-300">{r.delta}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Leaderboard opt-in */}
      <button
        type="button"
        role="switch"
        aria-checked={!!member.show_on_leaderboard}
        onClick={toggleLeaderboard}
        className="mt-4 flex min-h-[44px] w-full items-center gap-3 rounded-2xl bg-overlay p-4 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-ink">শীর্ষ অবদানকারী তালিকায় আমাকে দেখান</span>
          <span className="mt-0.5 block text-xs leading-snug text-ink-soft">
            চালু থাকলে আপনার নাম, পয়েন্ট ও ব্যাজ সবার তালিকায় দেখা যাবে
          </span>
        </span>
        <span className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${member.show_on_leaderboard ? 'bg-emerald-500' : 'bg-ink-soft/30'}`}>
          <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${member.show_on_leaderboard ? 'left-7' : 'left-1'}`} />
        </span>
      </button>
    </section>
  );
}
