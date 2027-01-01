'use client';

import { useCallback, useEffect, useState } from 'react';
import { getStoredToken, useMember } from '@/lib/member';
import { bnNum } from '@/lib/time';
import LoginPromptModal from './LoginPromptModal';

/**
 * Phase 18 — "🔔 বর্তমান অবস্থা জানতে চাই" button.
 * Login-gated: a logged-out tap opens the login prompt. One ACTIVE request
 * per member per road — after requesting, the button is disabled with
 * "✅ অনুরোধ পাঠানো হয়েছে". Requesting earns NO points (avoid gaming).
 * When a new update is posted, requests resolve server-side and requesters
 * get an in-app notification; the card refreshes with the new statuses.
 */
export default function StatusRequestButton({
  roadId,
  showPendingCount = false,
  onRequested,
  ownerId,
}: {
  roadId: number;
  /** who posted the latest update — they don't need to ask about their own post */
  ownerId?: number | null;
  /** Show "N জন জানতে চেয়েছে" subtly (detail page). */
  showPendingCount?: boolean;
  onRequested?: () => void;
}) {
  const { member } = useMember();
  const [requested, setRequested] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [error, setError] = useState('');
  const authHeaders = (): Record<string, string> => {
    const t = getStoredToken();
    return t ? { 'x-member-token': t } : {};
  };

  // the button only needs the server for a member (did I already ask?) or to show how many asked
  const needed = !!member || showPendingCount;
  const load = useCallback(async () => {
    if (!needed) return;
    try {
      const res = await fetch(`/api/roads/${roadId}/request`, { cache: 'no-store', headers: authHeaders() });
      const data = await res.json().catch(() => ({}));
      if (typeof data.requested === 'boolean') setRequested(data.requested);
      if (typeof data.pendingCount === 'number') setPendingCount(data.pendingCount);
    } catch {
      /* button stays in default state */
    }
  }, [roadId, needed]);

  useEffect(() => {
    if (member !== undefined) void load();
  }, [member, load]);

  async function ask() {
    if (member === undefined || loading || requested) return;
    if (member === null) {
      setShowLogin(true);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/roads/${roadId}/request`, { method: 'POST', headers: authHeaders() });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setShowLogin(true);
        return;
      }
      if (!res.ok) throw new Error(data?.error || 'অনুরোধ পাঠানো যায়নি — আবার চেষ্টা করুন');
      setRequested(true);
      if (typeof data.pendingCount === 'number') setPendingCount(data.pendingCount);
      onRequested?.();
    } catch (e) {
      // keep the button tappable, and say what went wrong
      setError(e instanceof Error ? e.message : 'অনুরোধ পাঠানো যায়নি — আবার চেষ্টা করুন');
    } finally {
      setLoading(false);
    }
  }

  // no need to ask about one's own post
  if (member && ownerId != null && member.id === ownerId) return null;

  return (
    <div className="w-full">
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          void ask();
        }}
        disabled={requested || member === undefined}
        aria-live="polite"
        className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-full border px-4 text-[13px] font-bold transition ${
          requested
            ? 'cursor-default border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
            : 'border-line bg-surface text-ink hover:bg-cream disabled:opacity-60'
        }`}
      >
        {loading ? 'পাঠানো হচ্ছে...' : requested ? '✅ অনুরোধ পাঠানো হয়েছে' : '🔔 বর্তমান অবস্থা জানতে চাই'}
      </button>
      {requested && (
        <p className="mt-1.5 text-center text-xs font-semibold text-ink-soft" data-testid="status-request-sent">
          পোস্টকারীকে জানানো হয়েছে — নতুন আপডেট এলে আপনি নোটিফিকেশন পাবেন।
        </p>
      )}
      {error && (
        <p role="alert" className="mt-1.5 text-center text-[13px] font-bold text-red-300" data-testid="status-request-error">
          {error}
        </p>
      )}
      {showPendingCount && pendingCount > 0 && (
        <p className="mt-1.5 text-center text-xs font-semibold text-ink-soft">
          {bnNum(pendingCount)} জন বর্তমান অবস্থা জানতে চেয়েছে
        </p>
      )}
      <LoginPromptModal
        open={showLogin}
        onClose={() => setShowLogin(false)}
        returnTo={`/roads/${roadId}`}
      />
    </div>
  );
}
