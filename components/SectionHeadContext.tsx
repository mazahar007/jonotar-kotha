'use client';

import { createContext, useContext } from 'react';
import type { BadgeColor } from '@/lib/home-sections';

/**
 * The heading a home section should show — text and line layout from admin → হোম সেকশন,
 * badge colour from the section's position. SampleSectionHead (and the survey heading) use it
 * over their own props when it is there; everywhere else nothing changes.
 */
export interface SectionHeadOverride {
  badge: string;
  title: string;
  gradient: string;
  subtext: string;
  stacked: boolean;
  color: BadgeColor;
  /** which section it is: its icon, colour and sign shape (lib/section-id.ts) */
  sec?: string;
}

export const SectionHeadContext = createContext<SectionHeadOverride | null>(null);
export const useSectionHead = () => useContext(SectionHeadContext);
