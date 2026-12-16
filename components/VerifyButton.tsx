'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { resolveVoterKey } from '@/lib/voter';
import { announceBadges } from '@/lib/badges-client';
import { broadcast, getMe, listen } from '@/lib/me-client';
import { VERIFY_BADGE_THRESHOLD } from '@/lib/types';
import { bnNum } from '@/lib/time';
import { IconCheck } from './icons';

type Sync = { reportId: number; voted: boolean; count: number };
const EVT = 'jk:verify';

/**
 * Phase 7 — "আমিও দেখেছি" verify toggle button.
 * Counts come from /api/reports/[id]/verify; the public app is login-free,
 * so anonymous voters are keyed by a stable localStorage id (m:<id> when a
 * registered member is logged in).
 * A tap changes the button at once (optimistic) and the server answer only
 * corrects it; every copy on the page (card + detail box) stays in step.
 */
export default function VerifyButton({
  reportId,
  variant = 'full',
}: {
  reportId: number;
  variant?: 'full' | 'compact';
}) {
  const [count, setCount] = useState<number | null>(null);
  const [voted, setVoted] = useState(false);
  const [memberId, setMemberId] = useState<number | null>(null);
  const [bump, setBump] = useState(0);
  const inFlight = useRef(false);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const me = await getMe();
        const mid = me?.id ?? null;
        if (live) setMemberId(mid);
        const key = encodeURIComponent(resolveVoterKey(mid));
        const res = await fetch(`/api/reports/${reportId}/verify?voter_key=${key}`, { cache: 'no-store' });
        if (res.ok && live) {
          const d = await res.json();
          setCount(typeof d.count === 'number' ? d.count : 0);
          setVoted(Boolean(d.voted));
        }
      } catch {
        /* stay silent — verify is enhancement, never blocks the page */
      }
    })();
    const off = listen<Sync>(EVT, (d) => {
      if (d.reportId !== reportId) return;
      setVoted(d.voted);
      setCount(d.count);
    });
    return () => {
      live = false;
      off();
    };
  }, [reportId]);

  const toggle = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    const prev = { voted, count: count ?? 0 };
    const next = { voted: !prev.voted, count: Math.max(0, prev.count + (prev.voted ? -1 : 1)) };
    setVoted(next.voted);
    setCount(next.count);
    setBump((b) => b + 1);
    broadcast<Sync>(EVT, { reportId, ...next });
    try {
      const res = await fetch(`/api/reports/${reportId}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voter_key: resolveVoterKey(memberId), member_id: memberId }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error('failed');
      const real = { voted: Boolean(d.voted), count: typeof d.count === 'number' ? d.count : next.count };
      if (real.voted !== next.voted || real.count !== next.count) {
        setVoted(real.voted);
        setCount(real.count);
        broadcast<Sync>(EVT, { reportId, ...real });
      }
      announceBadges(d.newBadges);
    } catch {
      setVoted(prev.voted);
      setCount(prev.count);
      broadcast<Sync>(EVT, { reportId, ...prev });
    } finally {
      inFlight.current = false;
    }
  }, [voted, count, reportId, memberId]);

  const verified = (count ?? 0) >= VERIFY_BADGE_THRESHOLD;
  const label = count == null ? '…' : bnNum(count);
  const press = 'select-none transition-[transform,background-color,color] duration-150 active:scale-90';

  if (variant === 'compact') {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={toggle}
          aria-pressed={voted}
          title={verified ? 'কমিউনিটি যাচাইকৃত' : 'আমিও দেখেছি'}
          aria-label={`আমিও দেখেছি — ${label} জন${verified ? ', যাচাইকৃত' : ''}`}
          className={`flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-sm font-bold ${press} ${
            voted ? 'bg-emerald-600 text-white shadow-[0_4px_14px_rgba(5,150,105,0.35)]' : 'bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
          }`}
          data-testid="verify-compact"
        >
          <IconCheck key={bump} className={`h-4 w-4 ${bump ? 'animate-[jk-pop_0.35s_ease-out]' : ''}`} />
          {label}
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-surface border border-line p-4 shadow-[0_2px_12px_rgba(0,0,0,0.05)]">
      <button
        type="button"
        onClick={toggle}
        aria-pressed={voted}
        className={`flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl text-base font-bold ${press} active:scale-[0.97] ${
          voted
            ? 'bg-emerald-600 text-white shadow-[0_6px_18px_rgba(5,150,105,0.3)]'
            : 'bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
        }`}
        data-testid="verify-full"
      >
        <IconCheck key={bump} className={`h-5 w-5 ${bump ? 'animate-[jk-pop_0.35s_ease-out]' : ''}`} />
        {voted ? 'যাচাই করেছেন' : 'আমিও দেখেছি'}
      </button>
      <p className="mt-2 text-center text-sm text-ink-soft">
        <span className="font-bold text-ink">{label}</span> জন এই রিপোর্ট যাচাই করেছেন
        {verified && <span className="ml-2 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-amber-300">যাচাইকৃত</span>}
      </p>
    </div>
  );
}
