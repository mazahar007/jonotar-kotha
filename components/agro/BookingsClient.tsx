'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import BottomNav from '../BottomNav';
import SectionHeader from '../SectionHeader';
import { getStoredToken, useMember } from '@/lib/member';
import { bnNum, timeAgoBn } from '@/lib/time';
import type { Booking } from '@/lib/agro-types';

const hdr = (): Record<string, string> => {
  const t = getStoredToken();
  return { 'Content-Type': 'application/json', ...(t ? { 'x-member-token': t } : {}) };
};
const BAR: Record<Booking['status'], string> = { requested: 'bg-amber-500', accepted: 'bg-emerald-500', declined: 'bg-red-500', cancelled: 'bg-slate-400' };
const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('bn-BD', { day: 'numeric', month: 'short', year: 'numeric' });
const nights = (a: string, b: string) => Math.max(1, Math.round((+new Date(`${b}T00:00:00`) - +new Date(`${a}T00:00:00`)) / 864e5) + 1);
const CHIP: Record<Booking['status'], [string, string]> = {
  requested: ['অপেক্ষায়', 'bg-amber-500/15 text-[color:var(--chip-amber-tx)]'],
  accepted: ['নিশ্চিত ✓', 'bg-emerald-500/15 text-[color:var(--chip-green-tx)]'],
  declined: ['গ্রহণ হয়নি', 'bg-red-500/15 text-[color:var(--chip-red-tx)]'],
  cancelled: ['বাতিল', 'bg-overlay text-ink-soft'],
};

/** /agro/bookings — machine rental requests: the ones I sent, and the ones for my machines. */
export default function BookingsClient() {
  const { member } = useMember();
  const [d, setD] = useState<{ sent: Booking[]; received: Booking[] } | null>(null);
  const [msg, setMsg] = useState('');
  const [tab, setTab] = useState<'received' | 'sent'>('received');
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
    <li className="jk-card relative overflow-hidden p-4 pl-5 sm:p-5 sm:pl-6" data-testid="booking-row">
      <span className={`absolute inset-y-0 left-0 w-1.5 ${BAR[b.status]}`} aria-hidden />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/12 text-2xl" aria-hidden>
            🚜
          </span>
          <div className="min-w-0">
            <p className="break-words text-base font-extrabold text-ink">{b.listing_title ?? 'যন্ত্র'}</p>
            <p className="mt-0.5 text-sm text-ink-soft">
              {mine ? 'মালিক' : 'অনুরোধকারী'}: <b className="text-ink">{mine ? b.owner_name ?? 'সদস্য' : b.requester_name ?? 'সদস্য'}</b> · {timeAgoBn(b.created_at)}
            </p>
          </div>
        </div>
        <span className={`shrink-0 rounded-full px-3 py-1 text-[13px] font-bold ${CHIP[b.status][1]}`}>{CHIP[b.status][0]}</span>
      </div>
      <p className="mt-3 inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl bg-overlay px-3.5 py-2 text-sm font-semibold text-ink">
        <span aria-hidden>🗓️</span>
        {day(b.date_from)} <span className="text-ink-soft">→</span> {day(b.date_to)}
        <span className="rounded-full bg-surface px-2 py-0.5 text-[13px] font-bold text-ink-soft">{bnNum(nights(b.date_from, b.date_to))} দিন</span>
      </p>
      {b.note && <p className="mt-2 break-words rounded-2xl border border-line px-3.5 py-2 text-sm text-ink">“{b.note}”</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {!mine && b.status === 'requested' && (
          <>
            <button onClick={() => act(b, 'accepted')} className="min-h-11 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white" data-testid="booking-accept">
              ✓ নিশ্চিত করুন
            </button>
            <button onClick={() => act(b, 'declined')} className="min-h-11 rounded-xl bg-red-500/10 px-4 text-sm font-bold text-[color:var(--chip-red-tx)]">
              গ্রহণ করছি না
            </button>
          </>
        )}
        {(b.status === 'requested' || b.status === 'accepted') && (mine || b.status === 'accepted') && (
          <button onClick={() => confirm('বুকিং বাতিল করবেন?') && act(b, 'cancelled')} className="min-h-11 rounded-xl border border-line px-4 text-sm font-bold text-ink-soft">
            বাতিল করুন
          </button>
        )}
      </div>
    </li>
  );

  const Empty = ({ icon, title, text, href, cta }: { icon: string; title: string; text: string; href: string; cta: string }) => (
    <div className="rounded-3xl border border-dashed border-line px-6 py-12 text-center">
      <p className="text-4xl" aria-hidden>
        {icon}
      </p>
      <p className="mt-3 font-extrabold text-ink">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-ink-soft">{text}</p>
      <Link href={href} className="btn-gradient mt-4 inline-flex min-h-11 items-center rounded-xl px-6 text-sm font-bold text-white">
        {cta}
      </Link>
    </div>
  );

  const waiting = d?.received.filter((b) => b.status === 'requested').length ?? 0;
  const rows = d ? (tab === 'received' ? d.received : d.sent) : [];

  return (
    <>
      <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-4 lg:pb-12" data-testid="agro-bookings">
        <Link href="/agro" className="mb-2 inline-flex items-center gap-1 text-sm font-bold text-brand">
          ← এগ্রো বিজনেস হাব
        </Link>
        <SectionHeader as="h1" gradient icon={<span className="text-2xl">🗓️</span>} tileClassName="bg-emerald-500/15 text-emerald-300" title="আমার বুকিং" subtitle="যন্ত্র ভাড়ার অনুরোধ — আপনার পাঠানো আর আপনার যন্ত্রে আসা। নিশ্চিত করলে দুই পক্ষই নোটিফিকেশন পান।" />
        {!member ? (
          <div className="mt-6 rounded-3xl border border-dashed border-line p-8 text-center">
            <p className="text-3xl" aria-hidden>🔐</p>
            <p className="mt-2 font-bold text-ink">বুকিং দেখতে লগইন করুন</p>
            <Link href="/signin?returnTo=/agro/bookings" className="btn-gradient mt-4 inline-flex min-h-11 items-center rounded-xl px-6 text-sm font-bold text-white">
              লগইন করুন
            </Link>
          </div>
        ) : d === null ? (
          <div className="mt-6 space-y-3">
            <div className="h-20 animate-pulse rounded-3xl bg-overlay" />
            <div className="h-40 animate-pulse rounded-3xl bg-overlay" />
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            {msg && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm font-semibold text-[color:var(--chip-red-tx)]">{msg}</p>}
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {[
                ['অপেক্ষায়', waiting, 'text-amber-500'],
                ['আমার যন্ত্রে', d.received.length, 'text-emerald-500'],
                ['আমি পাঠিয়েছি', d.sent.length, 'text-sky-500'],
              ].map(([label, n, tone]) => (
                <div key={String(label)} className="jk-card p-3 text-center sm:p-4">
                  <p className={`text-2xl font-extrabold sm:text-3xl ${tone}`}>{bnNum(Number(n))}</p>
                  <p className="mt-0.5 text-xs font-semibold text-ink-soft sm:text-[13px]">{label}</p>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-overlay p-1.5" role="tablist">
              {([['received', `📥 আমার যন্ত্রে অনুরোধ (${bnNum(d.received.length)})`], ['sent', `📤 আমার পাঠানো (${bnNum(d.sent.length)})`]] as const).map(([k, label]) => (
                <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`min-h-11 rounded-xl px-2 text-sm font-bold transition ${tab === k ? 'bg-surface text-brand shadow' : 'text-ink-soft hover:text-ink'}`} data-testid={`bk-tab-${k}`}>
                  {label}
                </button>
              ))}
            </div>
            {rows.length ? (
              <ul className="grid gap-3 lg:grid-cols-2">{rows.map((b) => <Row key={b.id} b={b} mine={tab === 'sent'} />)}</ul>
            ) : tab === 'received' ? (
              <Empty icon="📥" title="আপনার যন্ত্রে কোনো অনুরোধ নেই" text="যন্ত্র ভাড়া দিতে বিজ্ঞাপন দিন — কেউ বুক করতে চাইলে এখানে আসবে।" href="/agro/machines" cta="যন্ত্র ভাড়ার বিজ্ঞাপন দিন" />
            ) : (
              <Empty icon="🚜" title="এখনো কোনো যন্ত্র বুক করেননি" text="এলাকার ট্রাক্টর, হারভেস্টার, পাওয়ার টিলার — তারিখ বেছে অনুরোধ পাঠান।" href="/agro/machines" cta="যন্ত্র খুঁজুন" />
            )}
          </div>
        )}
      </main>
      <BottomNav />
    </>
  );
}
