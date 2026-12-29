'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { announceBadges } from '@/lib/badges-client';
import { broadcast, getMe, listen } from '@/lib/me-client';
import { bnNum } from '@/lib/time';

type Sync = { key: string; liked: boolean; count: number };
const EVT = 'jk:like';

/**
 * Phase 15 — লাইক বাটন (🤍/❤️ + সংখ্যা)। রিপোর্ট কার্ড, রিপোর্ট বিস্তারিত
 * ও প্রতিটি মন্তব্যে বসে। লগ-ইন করা সদস্যের লাইকে +১ পয়েন্ট (একবারই);
 * লগ-ইন ছাড়া চাপলে লগইন করার কথা বলে।
 * চাপ দিলেই বাটন বদলায় (optimistic); সার্ভারের উত্তর শুধু ঠিক করে দেয়।
 */
export default function LikeButton({
  targetType,
  targetId,
}: {
  targetType: 'report' | 'comment';
  targetId: number | string;
}) {
  const key = `${targetType}:${targetId}`;
  const [liked, setLiked] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [bump, setBump] = useState(0);
  const [hint, setHint] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [me, res] = await Promise.all([
          getMe(),
          fetch(`/api/likes?target_type=${targetType}&target_id=${encodeURIComponent(String(targetId))}`, { cache: 'no-store' }),
        ]);
        if (!live) return;
        setLoggedIn(me != null);
        if (res.ok) {
          const d = await res.json();
          setLiked(Boolean(d.liked));
          setCount(typeof d.count === 'number' ? d.count : 0);
        }
      } catch {
        /* enhancement — never blocks */
      }
    })();
    const off = listen<Sync>(EVT, (d) => {
      if (d.key !== key) return;
      setLiked(d.liked);
      setCount(d.count);
    });
    return () => {
      live = false;
      off();
    };
  }, [targetType, targetId, key]);

  useEffect(() => {
    if (!hint) return;
    const t = setTimeout(() => setHint(false), 2200);
    return () => clearTimeout(t);
  }, [hint]);

  const toggle = useCallback(async () => {
    if (loggedIn === false) {
      setHint(true);
      return;
    }
    if (inFlight.current || loggedIn === null) return;
    inFlight.current = true;
    const prev = { liked, count: count ?? 0 };
    const next = { liked: !prev.liked, count: Math.max(0, prev.count + (prev.liked ? -1 : 1)) };
    setLiked(next.liked);
    setCount(next.count);
    setBump((b) => b + 1);
    broadcast<Sync>(EVT, { key, ...next });
    try {
      const res = await fetch('/api/likes/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target_type: targetType, target_id: String(targetId) }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error('failed');
      const real = { liked: Boolean(d.liked), count: typeof d.count === 'number' ? d.count : next.count };
      if (real.liked !== next.liked || real.count !== next.count) {
        setLiked(real.liked);
        setCount(real.count);
        broadcast<Sync>(EVT, { key, ...real });
      }
      announceBadges(d.newBadges);
    } catch {
      setLiked(prev.liked);
      setCount(prev.count);
      broadcast<Sync>(EVT, { key, ...prev });
    } finally {
      inFlight.current = false;
    }
  }, [loggedIn, liked, count, key, targetType, targetId]);

  return (
    <span className="relative inline-flex">
      <button
        type="button"
        onClick={toggle}
        aria-pressed={liked}
        title={loggedIn === false ? 'লাইক দিতে লগিন করুন' : liked ? 'লাইক তুলে নিন' : 'লাইক দিন'}
        className={`flex min-h-[44px] select-none items-center gap-1.5 rounded-full px-3 text-sm font-bold transition-[transform,background-color,color] duration-150 active:scale-90 ${
          liked ? 'bg-rose-600 text-white shadow-[0_4px_14px_rgba(225,29,72,0.35)]' : 'bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
        } ${loggedIn === false ? 'opacity-80' : ''}`}
        data-testid="like-button"
      >
        <span key={bump} aria-hidden className={`text-base leading-none ${bump ? 'animate-[jk-pop_0.35s_ease-out]' : ''}`}>
          {liked ? '❤️' : '🤍'}
        </span>
        লাইক{count ? ` ${bnNum(count)}` : ''}
      </button>
      {hint && (
        <span
          role="status"
          className="absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 whitespace-nowrap rounded-xl bg-ink px-3 py-1.5 text-[13px] font-bold text-cream shadow-lg"
          data-testid="like-login-hint"
        >
          লাইক দিতে <a href="/signin" className="underline">লগইন করুন</a>
        </span>
      )}
    </span>
  );
}
