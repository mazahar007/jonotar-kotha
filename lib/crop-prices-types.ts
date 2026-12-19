/** Shared (client-safe) types for ইউনিয়নভিত্তিক ফসলের দাম (farm-gate crop prices). */

export const CROP_UNITS = ['মণ', 'কেজি', 'পিস', 'হালি', 'আঁটি', 'টন'];
export const CROP_CATEGORIES = ['দানাশস্য', 'অর্থকরী', 'তেলবীজ', 'সবজি', 'মসলা', 'ডাল', 'ফল', 'অন্যান্য'];

export interface Crop {
  id: number;
  name: string;
  unit: string;
  category: string;
  sort_order: number;
  is_active: boolean;
}

export type CropLevel = 'union' | 'upazila' | 'district' | 'division' | 'all';

/** One crop's price in the chosen area (robust median of the last 24 h). */
export interface CropSummary {
  crop_id: number;
  today: number | null;
  yesterday: number | null;
  min: number | null;
  max: number | null;
  /** reports in the last 24 h */
  n: number;
  last_at: string | null;
  /** nothing today → median of the last day that had reports (up to 7 days back) */
  last_known: number | null;
  last_known_at: string | null;
}

export interface CropBoard {
  crops: Crop[];
  summaries: CropSummary[];
  level: CropLevel;
  area: number | null;
  computed_at: string;
  needs_sql?: boolean;
  is_demo?: boolean;
}

export interface CropReport {
  id: number;
  crop_id: number;
  price: number;
  area_label: string;
  member_id: number | null;
  by_admin: boolean;
  created_at: string;
}
