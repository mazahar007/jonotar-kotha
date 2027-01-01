'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { getStoredToken, useMember } from '@/lib/member';
import { IconChevronRight } from '../icons';

/** Where a logged-out visitor lands after login: straight into the chat for this ad. */
export const chatAfterLogin = (listingId: number) => `/signin?returnTo=${encodeURIComponent(`/dashboard?tab=messages&listing=${listingId}`)}`;

/**
 * "💬 বার্তা পাঠান" — opens (or reuses) the in-site chat with the poster of a listing.
 * The server finds the poster from the listing; no phone/email is ever shown.
 * Logged out → the login page, which then opens this same chat.
 * `cta` draws it as the big gradient "যোগাযোগ ›" button of the detail view.
 * `ownerFallback` is shown instead when the viewer posted the ad (no chat with yourself).
 */
export default function MessageButton({
  listingId,
  ownerId,
  member: memberProp,
  wide = false,
  cta,
  ownerFallback = null,
}: {
  listingId: number;
  ownerId?: number | null;
  member?: boolean;
  wide?: boolean;
  cta?: string;
  ownerFallback?: ReactNode;
}) {
  const { member } = useMember();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const loggedIn = memberProp ?? !!member;
  if (member && ownerId && member.id === ownerId) return <>{ownerFallback}</>;
  const cls = cta
    ? 'btn-gradient inline-flex min-h-11 w-full flex-1 items-center justify-center gap-1.5 rounded-xl px-5 text-sm font-bold text-white disabled:opacity-60'
    : `inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 text-sm font-bold text-white transition hover:bg-sky-700 disabled:opacity-60 ${wide ? 'w-full sm:flex-1' : 'shrink-0'}`;
  const label = (text: string) =>
    cta ? (
      <>
        {text} <IconChevronRight className="h-4 w-4" />
      </>
    ) : (
      <>💬 {text}</>
    );
  const testId = cta ? 'dm-contact' : 'dm-start';

  if (!loggedIn) {
    return (
      <Link href={chatAfterLogin(listingId)} className={cls} data-testid={testId}>
        {label(cta ?? 'বার্তা পাঠান')}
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
    <span className={cta ? 'flex flex-1 flex-col' : wide ? 'contents' : 'inline-flex flex-col items-end'}>
      <button type="button" onClick={start} disabled={busy} className={cls} data-testid={testId}>
        {label(busy ? 'খুলছে…' : (cta ?? 'বার্তা পাঠান'))}
      </button>
      {error && <span className="mt-1 text-[13px] font-semibold text-red-500">{error}</span>}
    </span>
  );
}
