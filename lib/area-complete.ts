'use client';

import type { LocationIds } from './types';

type L = Pick<LocationIds, 'division_id' | 'district_id' | 'upazila_id' | 'thana_id' | 'union_id'>;

async function count(url: string): Promise<number> {
  try {
    const d = await (await fetch(url)).json();
    return Array.isArray(d) ? d.length : 0;
  } catch {
    return 1; // cannot tell → do not excuse the member
  }
}

/** All five filled in? */
export const areaFilled = (l: L): boolean => !!(l.division_id && l.district_id && l.upazila_id && l.thana_id && l.union_id);

/** What is still missing (বিভাগ, জেলা, উপজেলা, থানা, ইউনিয়ন) — as far as the form itself can tell. */
export function areaMissing(l: L): string[] {
  const out: string[] = [];
  if (!l.division_id) out.push('বিভাগ');
  if (!l.district_id) out.push('জেলা');
  if (!l.upazila_id) out.push('উপজেলা');
  if (!l.thana_id) out.push('থানা');
  if (!l.union_id) out.push('ইউনিয়ন');
  return out;
}

/**
 * Complete = বিভাগ, জেলা, উপজেলা, থানা and ইউনিয়ন are all chosen. Where the site has no
 * list yet for a level (the country is being added step by step), that level cannot be
 * required — otherwise the member could never reach 100%.
 */
export async function isAreaComplete(l: L): Promise<boolean> {
  if (areaFilled(l)) return true;
  if (!l.division_id) return false;
  if (!l.district_id) return (await count(`/api/locations/districts?division_id=${l.division_id}`)) === 0;
  if (!l.upazila_id) return (await count(`/api/locations/upazilas?district_id=${l.district_id}`)) === 0;
  const [th, un] = await Promise.all([
    l.thana_id ? 0 : count(`/api/locations/thanas?upazila_id=${l.upazila_id}`),
    l.union_id ? 0 : count(`/api/locations/unions?upazila_id=${l.upazila_id}`),
  ]);
  return th === 0 && un === 0;
}
