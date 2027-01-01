'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Road, RoadDetail } from '@/lib/types';
import { ROAD_STATUS_META } from '@/lib/road-status';
import { bnNum } from '@/lib/time';
import { IconClock, IconPin, IconRoute } from './icons';
import { QuickChips } from './QuickChips';
import LoginPromptModal from './LoginPromptModal';
import RoadStatusBadge from './RoadStatusBadge';
import StatusRequestButton from './StatusRequestButton';
import type { Preset } from '@/lib/presets';
import { useMember } from '@/lib/member';
import { canEditRoad } from '@/lib/road-owner';
import { ROAD_COOLDOWN_MS } from '@/lib/road-limits';

const VIDEO_EXT = ['.mp4', '.webm', '.mov', '.m4v'];

function isVideoUrl(url: string): boolean {
  const clean = url.split('?')[0].toLowerCase();
  return VIDEO_EXT.some((e) => clean.endsWith(e));
}

export default function RoadCard({
  road: initial,
  /** Phase 18 — false on the home slider: posted statuses show as
   *  display-only badges (no QuickChips, no taps). True on /roads + detail. */
  interactive = true,
}: {
  road: Road;
  interactive?: boolean;
}) {
  const [road, setRoad] = useState<Road>(initial);
  const { member } = useMember();
  const mine = canEditRoad(member ? member.id : null, road.latest_update);
  const [showLogin, setShowLogin] = useState(false);
  // Phase 17 — preset tapped while logged out → prefill /roads/submit.
  const [pendingPreset, setPendingPreset] = useState<Preset | null>(null);

  // Refresh when the parent list refetches (area filter change etc.).
  useEffect(() => {
    setRoad(initial);
  }, [initial]);

  function applyDetail(detail: RoadDetail) {
    const { updates: _updates, ...rest } = detail;
    setRoad(rest);
  }

  const latest = road.latest_update;
  const cover = latest?.media_url && !isVideoUrl(latest.media_url) ? latest.media_url : null;
  const breadcrumb = [road.union_name, road.upazila_name, road.district_name].filter(Boolean) as string[];
  const route = [road.from_place, road.to_place].filter(Boolean).join(' → ');
  const isSpot = road.kind === 'spot';

  return (
    <div className="jk-card jk-card-tap flex h-full min-w-0 flex-col overflow-hidden">
      {/* the state of the road is the first thing the eye meets */}
      <span aria-hidden className={`h-1.5 shrink-0 ${road.current_status ? ROAD_STATUS_META[road.current_status].dot : 'bg-overlay-strong'}`} />
      <Link href={`/roads/${road.id}`} prefetch={false} className="block">
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="" className="h-36 w-full object-cover" loading="lazy" />
        )}
        <div className="p-4 pb-0">
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              <h3 className="break-words text-[17px] font-bold leading-snug text-ink">{road.name}</h3>
              <p className="mt-0.5 flex items-start gap-1.5 text-sm leading-snug text-ink-soft">
                {isSpot ? <IconPin className="mt-px h-4 w-4 shrink-0" /> : <IconRoute className="mt-px h-4 w-4 shrink-0" />}
                <span className="min-w-0 break-words">{[isSpot ? 'মোড়' : route || 'রোড', isSpot ? road.locality_name : null, ...breadcrumb].filter((x, i, a) => x && a.indexOf(x) === i).join(', ')}</span>
              </p>
            </div>
            <span className="flex shrink-0 flex-col items-end gap-1">
              {(road.current_statuses.length ? road.current_statuses.slice(0, 3) : [null]).map((st) => (
                <RoadStatusBadge key={st ?? 'none'} status={st} />
              ))}
            </span>
          </div>
          <p className={`mt-2.5 line-clamp-2 text-[15px] leading-relaxed ${latest ? 'text-ink' : 'text-ink-soft'}`}>{latest ? latest.note : 'এখনো কোনো আপডেট আসেনি। প্রথম আপডেটটি দিন।'}</p>
          {latest && (
            <p className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-soft">
              <IconClock className="h-4 w-4 shrink-0" />
              {latest.time_ago}
              {road.update_count > 1 && `, মোট ${bnNum(road.update_count)}টি আপডেট`}
            </p>
          )}
        </div>
      </Link>

      <div className="flex flex-1 flex-col gap-2.5 p-4 pt-3" onClick={(e) => e.preventDefault()}>
        {interactive && mine && (
          <QuickChips
            // own last update → the next one opens 10 minutes later (the server also checks 5 a day)
            lockedUntil={latest && member && latest.member_id === member.id ? new Date(latest.created_at).getTime() + ROAD_COOLDOWN_MS : 0}
            roadId={road.id}
            kind={road.kind}
            onUpdated={applyDetail}
            onLoginRequired={(p) => {
              setPendingPreset(p);
              setShowLogin(true);
            }}
          />
        )}
        {!(interactive && mine) && (
          <div className="mt-auto">
            <StatusRequestButton roadId={road.id} ownerId={road.latest_update?.member_id ?? null} />
          </div>
        )}
      </div>
      <LoginPromptModal
        open={showLogin}
        onClose={() => {
          setShowLogin(false);
          setPendingPreset(null);
        }}
        returnTo={`/roads/submit?road_id=${road.id}${pendingPreset ? `&preset=${pendingPreset.key}` : ''}`}
      />
    </div>
  );
}
