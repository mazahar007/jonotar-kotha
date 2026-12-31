'use client';

import type { CSSProperties, ReactNode } from 'react';
import { useSectionHead } from './SectionHeadContext';
import { Tile } from './ui/ServiceTile';
import { SECTION_ID } from '@/lib/section-id';

/**
 * Phase 21ai — section header in the zilaseba-redesign sample's exact
 * language: small colored badge pill (with ring) + big bold headline with
 * a gradient span + muted subtext. Theme-aware via the app's CSS vars
 * (text-ink / text-ink-soft) and the light-theme pastel overrides in
 * globals.css, so it reads well in both dark and light themes.
 *
 * size="page"  → full-page sections (text-3xl sm:text-5xl, sample-exact)
 * size="feed"  → feed sections     (text-2xl sm:text-4xl, keeps hierarchy)
 */

const BADGE_TEXT = {
  violet: 'text-[color:var(--chip-violet-tx)]',
  emerald: 'text-[color:var(--chip-green-tx)]',
  amber: 'text-[color:var(--chip-amber-tx)]',
  red: 'text-[color:var(--chip-red-tx)]',
  teal: 'text-[color:var(--chip-teal-tx)]',
} as const;

export type SampleBadgeColor = keyof typeof BADGE_TEXT;

/** One headline style for every section, so the gap between the two lines is the same everywhere.
 *  1.2 line height: Bengali য-ফলা / কার marks need the room (1.0 made the lines nearly touch). */
export const HEAD_CLS = {
  page: 'text-[1.6rem] font-bold leading-[var(--head-lh)] tracking-tight sm:text-4xl',
  feed: 'text-[1.45rem] font-bold leading-[var(--head-lh)] tracking-tight sm:text-3xl',
} as const;

export default function SampleSectionHead({
  badge,
  color = 'violet',
  title,
  gradient,
  subtext,
  size = 'feed',
  align = 'left',
  action,
  stacked = false,
  split = false,
}: {
  badge: string;
  color?: SampleBadgeColor;
  /** Plain first part of the headline. */
  title: string;
  /** Second part, rendered with the brand gradient. */
  gradient: string;
  subtext?: ReactNode;
  size?: 'page' | 'feed';
  align?: 'left' | 'center';
  /** Optional right-side element on the badge row (e.g. "সব দেখুন" link). */
  action?: ReactNode;
  /** Gradient part on its own line (reference: "স্থানীয় সেবা<br>আপনার হাতের কাছে"). */
  stacked?: boolean;
  /** action stays beside the headline at every width. */
  split?: boolean;
}) {
  // Inside a home section: the heading text, line layout and badge colour set in admin.
  const o = useSectionHead();
  if (o) {
    badge = o.badge;
    title = o.title;
    gradient = o.gradient;
    stacked = o.stacked;
    color = o.color;
    // a subtext with a {placeholder} is filled in by the section itself (e.g. the member's area)
    if ((typeof subtext === 'string' || subtext == null) && !o.subtext.includes('{')) subtext = o.subtext || undefined;
  }
  if (o) {
    // on the home page every section has its own signboard: icon and name on its colour, then what it is for
    const id = SECTION_ID[o.sec ?? ''];
    return (
      <div className="jk-head jk-sign" data-sec={id ? o.sec : 'custom'} style={{ '--sc': id?.color ?? '#1e40af' } as CSSProperties}>
        <div className="jk-band">
          {id && <Tile icon={id.icon} tone="slate" size="sm" />}
          <p className="min-w-0 flex-1 truncate">{badge || id?.name}</p>
          {action ? <div className="jk-headact shrink-0">{action}</div> : null}
        </div>
        <div className="jk-signbody">
          <h2 className={`text-ink ${HEAD_CLS.feed}`}>
            {title} <span className="jk-signhi">{gradient}</span>
          </h2>
          {subtext ? <p className="mt-1 text-[15px] leading-relaxed text-ink-soft sm:text-base">{subtext}</p> : null}
        </div>
      </div>
    );
  }
  const centered = align === 'center';
  // two lines only where there is room for it; phones run the title on
  const br = stacked && !split ? <br className="hidden lg:block" /> : null;
  return (
    <div className={centered ? 'text-center' : undefined}>
      <div className={`jk-headrow flex gap-x-6 gap-y-1 ${centered ? 'flex-col items-center' : split ? 'items-end justify-between' : 'flex-wrap items-end justify-between'}`}>
        <div className="min-w-0">
          {badge && <p className={`jk-badge text-[13px] font-bold ${BADGE_TEXT[color]}`}>{badge}</p>}
          <h2 className={`mt-0.5 text-ink ${HEAD_CLS[size]}`}>
            {title} {br}
            <span className="text-gradient">{gradient}</span>
          </h2>
        </div>
        {action ? <div className="jk-headact relative shrink-0">{action}</div> : null}
      </div>
      {subtext ? <p className={`jk-headsub mt-1.5 line-clamp-2 text-[15px] leading-relaxed text-ink-soft sm:line-clamp-none sm:text-base ${centered ? 'mx-auto max-w-lg' : 'max-w-2xl'}`}>{subtext}</p> : null}
    </div>
  );
}
