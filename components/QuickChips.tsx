'use client';

import { useEffect, useRef, useState } from 'react';
import { useMember } from '@/lib/member';
import RoadCooldown, { useNow } from './RoadCooldown';
import {
  PRESET_GROUPS,
  QUICK_CHIPS_ROAD,
  QUICK_CHIPS_SPOT,
  type Preset,
} from '@/lib/presets';
import { ROAD_STATUS_META } from '@/lib/road-status';
import type { RoadDetail, RoadKind } from '@/lib/types';

/**
 * Phase 5 — এক-ক্লিক কুইক আপডেট.
 * Tapping a preset chip posts the update IMMEDIATELY (preset status +
 * preset label as the note + preset_key). The POST returns the refreshed
 * road detail, which the parent applies in place; a small "আপডেট হয়েছে ✓"
 * note confirms the tap (no confirm dialog — true one-click).
 * Phase 14: posting requires a logged-in member; a logged-out tap (or a
 * 401 from the API) triggers `onLoginRequired` instead.
 */

function usePresetPost(
  roadId: number,
  onUpdated?: (detail: RoadDetail) => void,
  onLoginRequired?: (preset: Preset) => void,
  /** known lock (e.g. own last update + 10 min) */
  lockedUntil = 0
) {
  // a 429 from the server (10-minute / 5-a-day rule) sets this too
  const [lock, setLock] = useState<{ until: number; daily: boolean }>({ until: 0, daily: false });
  const until = Math.max(lock.until, lockedUntil);
  const nowTick = useNow(until > Date.now());
  const locked = until > nowTick;
  const { member } = useMember();
  const [postingKey, setPostingKey] = useState<string | null>(null);
  const [justPosted, setJustPosted] = useState(false);
  const [failed, setFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function post(preset: Preset) {
    if (postingKey || locked) return;
    if (member === undefined) return; // session still resolving — ignore tap
    if (member === null) {
      // Phase 17 — pass the tapped preset so the caller can prefill /roads/submit.
      onLoginRequired?.(preset);
      return;
    }
    setPostingKey(preset.key);
    setFailed(false);
    try {
      const res = await fetch(`/api/roads/${roadId}/updates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: preset.status,
          note: preset.label,
          preset_key: preset.key,
          reporter_name: member?.name || '',
        }),
      });
      if (res.status === 401) {
        onLoginRequired?.(preset);
        return;
      }
      const data = await res.json().catch(() => null);
      if (res.status === 429) {
        const d = await res.json().catch(() => ({}));
        setLock({ until: Date.now() + (Number(d.wait_seconds) || 600) * 1000, daily: d.reason === 'daily' });
        return;
      }
      if (!res.ok) throw new Error('failed');
      if (data && typeof data === 'object' && 'updates' in data) {
        onUpdated?.(data as RoadDetail);
      }
      setJustPosted(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setJustPosted(false), 2600);
    } catch {
      setFailed(true);
    } finally {
      setPostingKey(null);
    }
  }

  return { post, postingKey, justPosted, failed, locked, until, daily: lock.daily && lock.until >= lockedUntil };
}

function Chip({
  preset,
  posting,
  disabled,
  onTap,
}: {
  preset: Preset;
  posting: boolean;
  disabled: boolean;
  onTap: () => void;
}) {
  const dot = ROAD_STATUS_META[preset.status].dot;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onTap();
      }}
      className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-line bg-cream px-3 py-2 text-xs font-bold text-ink transition hover:bg-cream-dark disabled:opacity-50"
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {posting ? 'যাচ্ছে...' : preset.short ?? preset.label}
    </button>
  );
}

function Feedback({ justPosted, failed }: { justPosted: boolean; failed: boolean }) {
  if (justPosted)
    return <span className="text-[11px] font-bold text-emerald-300">আপডেট হয়েছে ✓</span>;
  if (failed) return <span className="text-[11px] font-bold text-brand">পাঠানো যায়নি, আবার চেষ্টা করুন</span>;
  return null;
}

/** Compact one-tap chip row used on road/spot cards. */
export function QuickChips({
  roadId,
  kind,
  onUpdated,
  onLoginRequired,
  lockedUntil = 0,
}: {
  roadId: number;
  kind: RoadKind;
  onUpdated?: (detail: RoadDetail) => void;
  onLoginRequired?: (preset: Preset) => void;
  lockedUntil?: number;
}) {
  const { post, postingKey, justPosted, failed, locked, until, daily } = usePresetPost(roadId, onUpdated, onLoginRequired, lockedUntil);
  const presets = kind === 'spot' ? QUICK_CHIPS_SPOT : QUICK_CHIPS_ROAD;
  if (locked) return <RoadCooldown until={until} daily={daily} compact />;
  return (
    <div onClick={(e) => e.preventDefault()}>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-bold text-ink-soft">এক ট্যাপে জানান:</span>
        {presets.map((p) => (
          <Chip
            key={p.key}
            preset={p}
            posting={postingKey === p.key}
            disabled={postingKey !== null}
            onTap={() => post(p)}
          />
        ))}
        <Feedback justPosted={justPosted} failed={failed} />
      </div>
    </div>
  );
}

/** Full grouped preset panel used on the detail page, above the manual form. */
export function QuickPresetPanel({
  roadId,
  onUpdated,
  onLoginRequired,
  lockedUntil = 0,
  lockedDaily = false,
}: {
  roadId: number;
  onUpdated?: (detail: RoadDetail) => void;
  onLoginRequired?: (preset: Preset) => void;
  lockedUntil?: number;
  lockedDaily?: boolean;
}) {
  const { post, postingKey, justPosted, failed, locked, until, daily } = usePresetPost(roadId, onUpdated, onLoginRequired, lockedUntil);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  if (locked) return <RoadCooldown until={until} daily={daily || lockedDaily} />;
  return (
    <div className="space-y-2">
      {PRESET_GROUPS.map((g) => (
        <div key={g.title} className="rounded-2xl border border-line bg-surface/60">
          <button
            type="button"
            aria-expanded={openGroup === g.title}
            onClick={() => setOpenGroup(openGroup === g.title ? null : g.title)}
            className="flex min-h-11 w-full items-center justify-between gap-2 px-3.5 text-left text-sm font-bold text-ink"
          >
            {g.title}
            <svg className={`h-4 w-4 shrink-0 text-ink-soft transition-transform ${openGroup === g.title ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
            </svg>
          </button>
          {openGroup === g.title && (
          <div className="flex flex-wrap gap-1.5 px-3 pb-3">
            {g.presets.map((p) => (
              <button
                key={p.key}
                type="button"
                disabled={postingKey !== null}
                onClick={() => post(p)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-cream px-3.5 py-2 text-xs font-bold text-ink transition hover:bg-cream-dark disabled:opacity-50"
              >
                <span className={`h-1.5 w-1.5 rounded-full ${ROAD_STATUS_META[p.status].dot}`} />
                {postingKey === p.key ? 'যাচ্ছে...' : p.label}
              </button>
            ))}
          </div>
          )}
        </div>
      ))}
      <Feedback justPosted={justPosted} failed={failed} />
    </div>
  );
}
