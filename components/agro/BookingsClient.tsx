'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import BottomNav from '../BottomNav';
import SectionHeader from '../SectionHeader';
import { getStoredToken, useMember } from '@/lib/member';
import { timeAgoBn } from '@/lib/time';
import type { Booking } from '@/lib/agro-types';

const hdr = (): Record<string, string> => {
  const t = getStoredToken();
  return { 'Content-Type': 'application/json', ...(t ? { 'x-member-token': t } : {}) };
};
const CHIP: Record<Booking['status'], [string, string]> = {
  requested: ['অপেক্ষায়', 'bg-amber-500/15 text-amber-500'],
  accepted: ['নিশ্চিত ✓', 'bg-emerald-500/15 text-emerald-500'],
  declined: ['গ্রহণ হয়নি', 'bg-red-500/15 text-red-500'],
  cancelled: ['বাতিল', 'bg-overlay text-ink-soft'],
};

/** /agro/bookings — machine rental requests: the ones I sent, and the ones for my machines. */
export default function BookingsClient() {
  const { member } = useMember();
  const [d, setD] = useState<{ sent: Booking[]; received: Booking[] } | null>(null);
  const [msg, setMsg] = useState('');
  const load = useCallback(() => {
    fetch('/api/agro/bookings', { headers: hdr() })
      .then((r) => (r.ok ? r.json() : { sent: [], received: [] }))
      .then(setD)
      .catch(() => setD({ sent: [], received: [] }));
  }, []);
  useEffect(() => {
    if (member) load();
  }, [member, load]);

  async function act(b: Booking, status: Booking['status']) {
    setMsg('');
    const res = await fetch(`/api/agro/bookings/${b.id}`, { method: 'PATCH', headers: hdr(), body: JSON.stringify({ status }) }).catch(() => null);
    const j = await res?.json().catch(() => ({}));
    if (!res?.ok) return setMsg(j?.error || 'হয়নি');
    load();
  }

  const Row = ({ b, mine }: { b: Booking; mine: boolean }) => (
    <li className="rounded-2xl border border-line bg-surface p-4" data-testid="booking-row">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-bold text-ink">🚜 {b.listing_title ?? 'যন্ত্র'}</p>
          <p className="text-sm text-ink">
            {b.date_from} → {b.date_to}
          </p>
          <p className="text-xs text-ink-soft">
            {mine ? `মালিক: ${b.owner_name ?? 'সদস্য'}` : `অনুরোধকারী: ${b.requester_name ?? 'সদস্য'}`} · {timeAgoBn(b.created_at)}
          </p>
          {b.note && <p className="mt-1 break-words rounded-xl bg-overlay px-3 py-1.5 text-sm text-ink">“{b.note}”</p>}
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${CHIP[b.status][1]}`}>{CHIP[b.status][0]}</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {!mine && b.status === 'requested' && (
          <>
            <button onClick={() => act(b, 'accepted')} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white" data-testid="booking-accept">
              ✓ নিশ্চিত করুন
            </button>
            <button onClick={() => act(b, 'declined')} className="rounded-xl bg-red-500/10 px-4 py-2 text-sm font-bold text-red-500">
              গ্রহণ করছি না
            </button>
          </>
        )}
        {(b.status === 'requested' || b.status === 'accepted') && (mine || b.status === 'accepted') && (
          <button onClick={() => confirm('বুকিং বাতিল করবেন?') && act(b, 'cancelled')} className="rounded-xl border border-line px-4 py-2 text-sm font-bold text-ink-soft">
            বাতিল করুন
          </button>
        )}
      </div>
    </li>
  );

  return (
    <>
      <main className="mx-auto w-full max-w-4xl px-4 pb-10 pt-4" data-testid="agro-bookings">
        <Link href="/agro" className="mb-2 inline-flex items-center gap-1 text-sm font-bold text-brand">
          ← এগ্রো বিজনেস হাব
        </Link>
        <SectionHeader as="h1" gradient icon={<span className="text-2xl">🗓️</span>} tileClassName="bg-emerald-500/15 text-emerald-300" title="আমার বুকিং" subtitle="যন্ত্র ভাড়ার অনুরোধ — আপনার পাঠানো আর আপনার যন্ত্রে আসা। নিশ্চিত করলে দুই পক্ষই নোটিফিকেশন পান।" />
        {!member ? (
          <p className="mt-6 rounded-2xl border border-dashed border-line p-6 text-center text-sm text-ink">
            বুকিং দেখতে{' '}
            <Link href="/signin?returnTo=/agro/bookings" className="font-bold text-brand underline">
              লগইন করুন
            </Link>
            ।
          </p>
        ) : d === null ? (
          <div className="mt-6 h-40 animate-pulse rounded-2xl bg-overlay" />
        ) : (
          <div className="mt-6 space-y-8">
            {msg && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-500">{msg}</p>}
            <section>
              <h2 className="mb-3 text-lg font-extrabold text-ink">📥 আমার যন্ত্রে অনুরোধ</h2>
              {d.received.length ? (
                <ul className="space-y-2.5">{d.received.map((b) => <Row key={b.id} b={b} mine={false} />)}</ul>
              ) : (
                <p className="text-sm text-ink-soft">
                  কোনো অনুরোধ নেই। যন্ত্র ভাড়া দিতে{' '}
                  <Link href="/agro/machines" className="font-bold text-brand underline">
                    বিজ্ঞাপন দিন
                  </Link>
                  ।
                </p>
              )}
            </section>
            <section>
              <h2 className="mb-3 text-lg font-extrabold text-ink">📤 আমার পাঠানো অনুরোধ</h2>
              {d.sent.length ? (
                <ul className="space-y-2.5">{d.sent.map((b) => <Row key={b.id} b={b} mine />)}</ul>
              ) : (
                <p className="text-sm text-ink-soft">
                  এখনো কোনো যন্ত্র বুক করেননি —{' '}
                  <Link href="/agro/machines" className="font-bold text-brand underline">
                    যন্ত্র খুঁজুন
                  </Link>
                  ।
                </p>
              )}
            </section>
          </div>
        )}
      </main>
      <BottomNav />
    </>
  );
}
