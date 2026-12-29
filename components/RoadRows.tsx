'use client';

import Link from 'next/link';
import type { Road } from '@/lib/types';
import { ROAD_STATUS_LABEL } from '@/lib/types';
import { ROAD_STATUS_META } from '@/lib/road-status';
import { IconChevronRight } from './icons';

/** Many places at a glance: what is wrong where, since when. A tap opens the place. */
export default function RoadRows({ roads, short }: { roads: Road[]; /** phones show only this many */ short?: number }) {
  return (
    <ul className="grid gap-1.5 md:grid-cols-2" data-testid="road-rows">
      {roads.map((r, i) => {
        const st = r.current_statuses[0] ?? null;
        const place = [r.kind === 'spot' ? r.locality_name : [r.from_place, r.to_place].filter(Boolean).join(' থেকে '), r.union_name, r.upazila_name, r.district_name].filter((x, k, a): x is string => !!x && x !== r.name && a.indexOf(x) === k);
        return (
          <li key={r.id} className={short && i >= short ? 'hidden md:block' : ''}>
            <Link href={`/roads/${r.id}`} prefetch={false} className="group flex h-full min-h-[76px] items-center gap-3 rounded-2xl border border-line p-3 transition-colors hover:border-line-strong hover:bg-overlay active:bg-overlay">
              <span aria-hidden className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-[22px] ${st ? ROAD_STATUS_META[st].badge : 'bg-overlay'}`}>
                {st ? ROAD_STATUS_META[st].icon : '🛣️'}
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 break-words text-base font-bold leading-snug text-ink">{r.name}</span>
                <span className="mt-0.5 block text-sm font-semibold leading-snug text-ink">
                  {st ? r.current_statuses.slice(0, 2).map((s) => ROAD_STATUS_LABEL[s]).join(', ') : 'এখনো আপডেট নেই'}
                  {r.latest_update && <span className="font-normal text-ink-soft">, {r.latest_update.time_ago}</span>}
                </span>
                {place.length > 0 && <span className="block truncate text-[13px] text-ink-soft">{place.join(', ')}</span>}
              </span>
              <IconChevronRight className="h-5 w-5 shrink-0 text-ink-soft transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
