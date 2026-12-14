import type { LocationIds, Report } from './types';

const LEVELS = ['union_id', 'thana_id', 'upazila_id', 'district_id', 'division_id'] as const;

export const hasArea = (a: LocationIds | null | undefined): a is LocationIds =>
  !!a && LEVELS.some((k) => a[k] != null);

/**
 * Does a report belong to the chosen area? Starting from the most specific
 * level the report itself has, it must equal the chosen value at that level
 * (e.g. a report tagged to উপজেলা X shows for X and for its জেলা/বিভাগ, but
 * not for another উপজেলা). Reports without any place never match an area.
 */
export function inArea(r: Pick<Report, 'division_id' | 'district_id' | 'upazila_id' | 'thana_id' | 'union_id'>, sel: LocationIds | null): boolean {
  if (!hasArea(sel)) return true;
  // deepest chosen level first
  for (const k of LEVELS) {
    if (sel[k] == null) continue;
    if (r[k] != null) return r[k] === sel[k];
  }
  return false;
}

export function areaQuery(sel: LocationIds): string {
  const p = new URLSearchParams();
  for (const k of ['division_id', 'district_id', 'upazila_id', 'thana_id', 'union_id'] as const) {
    if (sel[k] != null) p.set(k, String(sel[k]));
  }
  return p.toString();
}
