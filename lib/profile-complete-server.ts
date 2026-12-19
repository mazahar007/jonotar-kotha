import { getDistricts, getThanas, getUnions, getUpazilas } from './store';
import { areaAllFilled, profilePct, type CompletenessInput } from './profile-complete';

type L = { division_id: number | null; district_id: number | null; upazila_id: number | null; thana_id: number | null; union_id: number | null };

/** Same rule as the dashboard: a level the site has no list for yet is not required. */
async function areaComplete(l: L): Promise<boolean> {
  if (areaAllFilled(l)) return true;
  if (!l.division_id) return false;
  try {
    if (!l.district_id) return (await getDistricts(l.division_id)).length === 0;
    if (!l.upazila_id) return (await getUpazilas(l.district_id)).length === 0;
    const [th, un] = await Promise.all([l.thana_id ? [] : getThanas(l.upazila_id), l.union_id ? [] : getUnions(l.upazila_id)]);
    return th.length === 0 && un.length === 0;
  } catch {
    return false;
  }
}

/** true only when the profile is 100% complete — the one rule for "ভেরিফাইড সদস্য". */
export async function isProfileComplete(m: CompletenessInput & { home: L; current: L }, reportsCount: number): Promise<boolean> {
  // Cheap checks first: most incomplete profiles stop here without a lookup.
  if (profilePct(m, reportsCount, true) < 100) return false;
  const [h, c] = await Promise.all([areaComplete(m.home), areaComplete(m.current)]);
  return h && c;
}
