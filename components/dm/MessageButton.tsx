'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { getStoredToken, useMember } from '@/lib/member';

/**
 * "💬 বার্তা পাঠান" — opens (or reuses) the in-site chat with the poster of a listing.
 * The server finds the poster from the listing; no phone/email is ever shown.
 */
export default function MessageButton({ listingId, ownerId, member: memberProp, wide = false }: { listingId: number; ownerId?: number | null; member?: boolean; wide?: boolean }) {
  const { member } = useMember();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const loggedIn = memberProp ?? !!member;
  if (member && ownerId && member.id === ownerId) return null;
  const cls = `inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 text-sm font-bold text-white transition hover:bg-sky-700 disabled:opacity-60 ${wide ? 'w-full sm:flex-1' : 'shrink-0'}`;

  if (!loggedIn) {
    const back = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/';
    return (
      <Link href={`/signin?returnTo=${encodeURIComponent(back)}`} className={cls} data-testid="dm-start">
        💬 বার্তা পাঠান
      </Link>
    );
  }

  async function start() {
    setBusy(true);
    setError('');
    const t = getStoredToken();
    const res = await fetch('/api/dm', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(t ? { 'x-member-token': t } : {}) }, body: JSON.stringify({ listing_id: listingId }) }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    setBusy(false);
    if (!res?.ok) return setError(d?.error || 'চ্যাট খোলা যায়নি');
    router.push(`/dashboard?tab=messages&t=${d.id}`);
  }

  return (
    <span className={wide ? 'contents' : 'inline-flex flex-col items-end'}>
      <button type="button" onClick={start} disabled={busy} className={cls} data-testid="dm-start">
        💬 {busy ? 'খুলছে…' : 'বার্তা পাঠান'}
      </button>
      {error && <span className="mt-1 text-xs font-semibold text-red-500">{error}</span>}
    </span>
  );
}
