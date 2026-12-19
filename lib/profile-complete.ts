/**
 * One rule for "ভেরিফাইড সদস্য": the profile must be 100% complete.
 * The five steps are the same ones the dashboard ring counts.
 * Pure helpers here; the server check (which can excuse area levels the
 * site has no list for yet) lives in profile-complete-server.ts.
 */

type L = { division_id: number | null; district_id: number | null; upazila_id: number | null; thana_id: number | null; union_id: number | null };

export interface CompletenessInput {
  account_status: 'verified' | 'unverified';
  profile: { occupation?: string | null; blood_group?: string | null; gender?: string | null; avatar_url?: string | null } | null;
}

export const areaAllFilled = (l: L): boolean => !!(l.division_id && l.district_id && l.upazila_id && l.thana_id && l.union_id);

export function profileStepsDone(m: CompletenessInput, reportsCount: number, areaDone: boolean) {
  const p = m.profile;
  return {
    info: !!(p?.occupation && p?.blood_group && p?.gender),
    area: areaDone,
    photos: !!p?.avatar_url,
    reports: reportsCount > 0,
    account: m.account_status === 'verified',
  };
}

export function profilePct(m: CompletenessInput, reportsCount: number, areaDone: boolean): number {
  const s = Object.values(profileStepsDone(m, reportsCount, areaDone));
  return Math.round((s.filter(Boolean).length / s.length) * 100);
}
