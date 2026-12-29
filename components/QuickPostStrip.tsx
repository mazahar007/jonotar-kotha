'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { LocationSelection } from '@/components/LocationPicker';
import { areaQuery, hasArea } from '@/lib/area-scope';
import LoginPromptModal from '@/components/LoginPromptModal';
import { AreaSheet } from '@/components/AreaPill';
import RoadCooldown, { useNow } from '@/components/RoadCooldown';
import { getStoredToken, useMember } from '@/lib/member';
import { announceBadges } from '@/lib/badges-client';
import { PRESETS, type Preset } from '@/lib/presets';
import { ROAD_STATUS_META } from '@/lib/road-status';

/**
 * "এক ট্যাপে জানান": nine ready messages. The box always says which place the message
 * goes to, and has its own button to change it. A tap waits a few seconds with an undo
 * button before it is sent; leaving the page sends it, because the tap was meant.
 *
 * - Logged-out tap → login prompt (no post).
 * - No place known → the place is asked first.
 */

const STRIP_PRESET_KEYS = [
  'heavy_traffic',
  'light_traffic',
  'incident',
  'power_out',
  'power_back',
  'road_bad',
  'waterlogged',
  'accident',
  'all_normal',
];

const STRIP_PRESETS: Preset[] = STRIP_PRESET_KEYS.map((k) =>
  PRESETS.find((p) => p.key === k)
).filter((p): p is Preset => Boolean(p));

const LAST_PRESET_KEY = 'jk_last_preset';
/** time to take a tap back */
const UNDO_MS = 4000;

type Held = { preset: Preset; area: LocationSelection; label: string };
const send = (h: Held) => {
  const t = getStoredToken();
  return fetch('/api/roads/quick-post', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(t ? { 'x-member-token': t } : {}) }, body: JSON.stringify({ preset_key: h.preset.key, ...h.area }), keepalive: true });
};

/**
 * Where a tap posts: the place chosen in the box; else the area the list shows; else the
 * member's own current area.
 */
export default function QuickPostStrip({
  onPosted,
  area,
  areaLabel,
}: {
  onPosted?: () => void;
  area?: LocationSelection | null;
  areaLabel?: string;
}) {
  const { member } = useMember();
  const areaKey = JSON.stringify(area ?? null);
  const [own, setOwn] = useState<{ sel: LocationSelection; label: string } | null>(null);
  const [choosing, setChoosing] = useState(false);

  const [showLogin, setShowLogin] = useState(false);
  const [pendingPreset, setPendingPreset] = useState<Preset | null>(null);
  const [posting, setPosting] = useState(false);
  const [held, setHeldState] = useState<Held | null>(null);
  const heldRef = useRef<Held | null>(null);
  const timer = useRef(0);
  const [successId, setSuccessId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [lastPreset, setLastPreset] = useState<string | null>(null);
  const [lock, setLock] = useState<{ until: number; daily: boolean }>({ until: 0, daily: false });
  const lockNow = useNow(lock.until > Date.now());
  const locked = lock.until > lockNow;
  // the list moved to another area: the box follows it
  useEffect(() => setOwn(null), [areaKey]);

  useEffect(() => {
    try {
      setLastPreset(localStorage.getItem(LAST_PRESET_KEY));
    } catch {
      /* ignore */
    }
  }, []);

  const listArea = hasArea(area) ? area : null;
  const place: LocationSelection | null = own?.sel ?? listArea ?? (member && hasArea(member.current) ? member.current : null);
  const placeLabel = own ? own.label : listArea ? areaLabel || 'নির্বাচিত এলাকা' : (member && member.current_breadcrumb) || 'আপনার এলাকা';
  // the wait belongs to one place: another area starts fresh
  const placeKey = JSON.stringify(place);
  useEffect(() => setLock({ until: 0, daily: false }), [placeKey]);

  const setHeld = (h: Held | null) => {
    window.clearTimeout(timer.current);
    heldRef.current = h;
    setHeldState(h);
  };
  const hold = (preset: Preset, sel: LocationSelection, label: string) => {
    setError('');
    setSuccessId(null);
    const h = { preset, area: sel, label };
    setHeld(h);
    timer.current = window.setTimeout(() => void post(h), UNDO_MS);
  };
  // leaving the page is not taking it back
  useEffect(() => {
    const flush = () => {
      const h = heldRef.current;
      if (!h) return;
      window.clearTimeout(timer.current);
      heldRef.current = null;
      void send(h).catch(() => {});
    };
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);

  function tap(preset: Preset) {
    if (member === undefined || posting) return; // still resolving session
    setPendingPreset(preset);
    if (!member) return setShowLogin(true);
    if (!place) return setChoosing(true);
    hold(preset, place, placeLabel);
  }

  async function choose(sel: LocationSelection) {
    setChoosing(false);
    const label: string = await fetch(`/api/roads/quick-post?${areaQuery(sel)}`)
      .then((r) => r.json())
      .then((d) => d?.label || 'নির্বাচিত এলাকা')
      .catch(() => 'নির্বাচিত এলাকা');
    setOwn({ sel, label });
    // the tap that opened the question goes on from here
    if (!place && pendingPreset) hold(pendingPreset, sel, label);
  }

  async function post(h: Held) {
    const preset = h.preset;
    setHeld(null);
    setPosting(true);
    try {
      const res = await send(h);
      const data = await res.json().catch(() => null);
      if (res.status === 401) {
        // logged in, but the account still waits for approval (or is on hold): logging in again would not help
        if (member) setError('আপনার অ্যাকাউন্ট অনুমোদন হলে এখান থেকে পোস্ট করতে পারবেন।');
        else setShowLogin(true);
        return;
      }
      if (res.status === 429) {
        // 10-minute / 5-a-day rule for this place
        setLock({ until: Date.now() + (Number(data?.wait_seconds) || 600) * 1000, daily: data?.reason === 'daily' });
        return;
      }
      if (!res.ok) throw new Error((data && data.error) || 'পাঠানো যায়নি');
      try {
        localStorage.setItem(LAST_PRESET_KEY, preset.key);
      } catch {
        /* ignore */
      }
      setLastPreset(preset.key);
      setSuccessId(data?.detail?.id ?? null);
      announceBadges(data?.newBadges);
      onPosted?.();
    } catch (e) {
      setError(e instanceof Error && !/fetch/i.test(e.message) ? e.message : 'পাঠানো যায়নি। আবার চেষ্টা করুন।');
    } finally {
      setPosting(false);
    }
  }

  const loading = member === undefined;

  // Phase 17 — login redirect target: submit page with the tapped preset +
  // effective area prefilled.
  const loginReturnTo = (() => {
    const q = place ? areaQuery(place) : '';
    const base = pendingPreset ? `preset=${pendingPreset.key}` : '';
    const query = [base, q].filter(Boolean).join('&');
    return `/roads/submit${query ? `?${query}` : ''}`;
  })();

  return (
    <div className="jk-card p-4 sm:p-5" data-testid="quickpost">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg font-bold text-ink">এক ট্যাপে জানান</h3>
        <Link href="/roads/submit" className="jk-more shrink-0">
          লিখে জানান
        </Link>
      </div>
      {member && (
        <button type="button" onClick={() => { setPendingPreset(null); setChoosing(true); }} className="mt-1.5 flex min-h-12 w-full items-center gap-2 rounded-2xl bg-overlay px-3.5 py-2 text-left text-[15px] text-ink transition-colors hover:bg-overlay-strong" data-testid="quickpost-place">
          <span aria-hidden>📍</span>
          <span className="min-w-0 flex-1 leading-snug">
            {place ? (
              <>
                <span className="text-ink-soft">যেখানকার খবর:</span> <b data-testid="quickpost-target">{placeLabel}</b>
              </>
            ) : (
              <b>কোন এলাকার খবর? বেছে নিন</b>
            )}
          </span>
          <span className="shrink-0 font-bold text-[color:var(--chip-blue-tx)]">{place ? 'বদলান' : 'বাছুন'}</span>
        </button>
      )}
      {locked && (
        <div className="mt-2.5">
          <RoadCooldown until={lock.until} daily={lock.daily} />
        </div>
      )}
      <div className="mt-2.5 grid grid-cols-3 gap-2">
        {STRIP_PRESETS.map((p) => {
          const meta = ROAD_STATUS_META[p.status];
          const on = held?.preset.key === p.key;
          return (
            <button
              key={p.key}
              type="button"
              disabled={loading || posting || locked}
              onClick={() => tap(p)}
              aria-pressed={on}
              className={`flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-2xl border px-1 py-2 text-sm font-bold leading-tight text-ink transition-[transform,background-color,border-color] duration-150 active:scale-[0.96] disabled:opacity-60 ${
                on ? 'border-[#2563eb] bg-[#2563eb]/10' : lastPreset === p.key ? 'border-line-strong bg-overlay' : 'border-line bg-surface hover:bg-overlay'
              }`}
            >
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl text-xl ${meta.badge}`} aria-hidden>
                {meta.icon}
              </span>
              {p.short ?? p.label}
            </button>
          );
        })}
      </div>

      {/* one line of fixed height: what will happen, or what has */}
      <div className="mt-2.5 min-h-[52px]" role="status">
        {held ? (
          <div className="relative flex min-h-[52px] items-center gap-3 overflow-hidden rounded-2xl bg-ink px-3.5 py-1.5 text-[var(--bg)]" data-testid="quickpost-undo">
            <span className="min-w-0 flex-1 text-sm font-semibold leading-snug">
              “{held.preset.short ?? held.preset.label}” যাচ্ছে, {held.label}
            </span>
            <button type="button" onClick={() => setHeld(null)} className="min-h-11 shrink-0 rounded-xl bg-[var(--bg)] px-4 text-[15px] font-bold text-ink">
              ফেরান
            </button>
            <span key={held.preset.key} aria-hidden className="jk-undo absolute inset-x-0 bottom-0 h-1 origin-left bg-[#3b82f6]" style={{ animationDuration: `${UNDO_MS}ms` }} />
          </div>
        ) : posting ? (
          <p className="flex min-h-[52px] items-center px-1 text-[15px] font-semibold text-ink-soft">পাঠানো হচ্ছে…</p>
        ) : successId !== null ? (
          <div className="flex min-h-[52px] items-center gap-3 rounded-2xl bg-emerald-500/10 px-3.5 py-1.5" data-testid="quickpost-done">
            <span className="min-w-0 flex-1 text-sm font-bold leading-snug text-ink">✅ পোস্ট হয়েছে, এখানে আর বদলানো যাবে না</span>
            <Link href={`/roads/${successId}`} className="jk-more">
              দেখুন
            </Link>
          </div>
        ) : error ? (
          <p className="flex min-h-[52px] items-center px-1 text-[15px] font-bold text-[color:var(--chip-red-tx)]">{error}</p>
        ) : (
          <p className="flex min-h-[52px] items-center px-1 text-sm leading-snug text-ink-soft">{member ? 'চাপ দিলে ৪ সেকেন্ড পর পোস্ট হবে, এর মধ্যে ফেরানো যায়।' : 'পোস্ট করতে আগে লগইন করুন।'}</p>
        )}
      </div>

      {choosing && <AreaSheet title="কোন এলাকার খবর জানাচ্ছেন?" start={place} onClose={() => setChoosing(false)} onPick={(s) => void choose(s)} />}
      <LoginPromptModal
        open={showLogin}
        onClose={() => {
          setShowLogin(false);
          setPendingPreset(null);
        }}
        returnTo={loginReturnTo}
      />
    </div>
  );
}
