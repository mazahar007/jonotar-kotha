/** Shared (client-safe) types for স্বাস্থ্য সেবা. */

export const FACILITY_KINDS = [
  { key: 'hospital', label: 'হাসপাতাল', emoji: '🏥' },
  { key: 'clinic', label: 'ক্লিনিক', emoji: '🩺' },
  { key: 'diagnostic', label: 'ডায়াগনস্টিক সেন্টার', emoji: '🧪' },
  { key: 'pharmacy', label: 'ফার্মেসি', emoji: '💊' },
  { key: 'ambulance', label: 'অ্যাম্বুলেন্স', emoji: '🚑' },
] as const;
export type FacilityKind = (typeof FACILITY_KINDS)[number]['key'];

/** Filter groups for hospitals & clinics: সরকারি / বেসরকারি / ক্লিনিক / ডায়াগনস্টিক. */
export const FACILITY_TYPES = [
  { key: 'govt', label: 'সরকারি' },
  { key: 'private', label: 'বেসরকারি' },
  { key: 'clinic', label: 'ক্লিনিক' },
  { key: 'diagnostic', label: 'ডায়াগনস্টিক' },
] as const;
export type FacilityType = (typeof FACILITY_TYPES)[number]['key'];
/** Government places count as সরকারি whatever their kind; private ones go by kind. */
export function facilityType(f: { kind: string; govt: boolean }): FacilityType | null {
  if (f.govt) return 'govt';
  if (f.kind === 'clinic') return 'clinic';
  if (f.kind === 'diagnostic') return 'diagnostic';
  if (f.kind === 'hospital') return 'private';
  return null;
}

export const kindOf = (k: string) => FACILITY_KINDS.find((x) => x.key === k) ?? FACILITY_KINDS[0];

export interface HealthFacility {
  id: number;
  kind: FacilityKind;
  name: string;
  address: string;
  phone: string;
  district_id: number | null;
  /** এরিয়া inside the district (e.g. ধানমন্ডি, চরপাড়া); '' when unknown. */
  area?: string;
  /** Optional Google Maps link for the exact spot (schema-v28). */
  map_url?: string;
  is_24h: boolean;
  open_night: boolean;
  govt: boolean;
  departments: string;
  notes: string;
  verified_at: string | null;
  sort_order: number;
  created_at: string;
  district_name?: string | null;
  division_id?: number | null;
  division_name?: string | null;
  is_demo?: boolean;
}

export interface HealthDoctor {
  id: number;
  name: string;
  specialty: string;
  degrees: string;
  facility_id: number | null;
  chamber: string;
  days: string;
  time_text: string;
  fee_min: number | null;
  fee_max: number | null;
  serial_phone: string;
  district_id: number | null;
  /** Optional photo (schema-v28). */
  photo_url?: string;
  verified_at: string | null;
  created_at: string;
  facility_name?: string | null;
  district_name?: string | null;
  /** The doctor's own district, else the chamber hospital's. */
  effective_district_id?: number | null;
  /** The chamber hospital's এরিয়া. */
  area?: string;
  division_id?: number | null;
  division_name?: string | null;
  is_demo?: boolean;
}

export interface HealthTest {
  id: number;
  facility_id: number;
  test_name: string;
  price_min: number | null;
  price_max: number | null;
  verified_at: string | null;
  created_at: string;
  facility_name?: string | null;
  facility_phone?: string | null;
  facility_address?: string | null;
  district_id?: number | null;
  division_id?: number | null;
  area?: string;
  is_demo?: boolean;
}

export type HealthTarget = 'facility' | 'doctor' | 'test';

export interface HealthFeedback {
  id: number;
  target_type: HealthTarget;
  target_id: number;
  message: string;
  contact: string;
  resolved: boolean;
  created_at: string;
  target_label?: string;
}

export interface HealthData {
  facilities: HealthFacility[];
  doctors: HealthDoctor[];
  tests: HealthTest[];
  /** The live database has no health tables yet (schema-v25 not run). */
  needs_sql?: boolean;
  /** The এরিয়া column (schema-v27) is not in the live database yet. */
  needs_area_sql?: boolean;
  /** The map link / doctor photo columns (schema-v28) are not there yet. */
  needs_v28_sql?: boolean;
}

/** Suggestions for the admin form and the public filter chips. */
export const SPECIALTIES = [
  'মেডিসিন', 'শিশু রোগ', 'গাইনি ও প্রসূতি', 'হৃদরোগ', 'অর্থোপেডিক্স (হাড়)', 'চর্ম ও যৌন',
  'নাক-কান-গলা', 'চক্ষু', 'দন্ত', 'নিউরোলজি', 'কিডনি', 'ডায়াবেটিস ও হরমোন', 'মানসিক স্বাস্থ্য', 'সার্জারি',
];

export const COMMON_TESTS = [
  'CBC', 'ব্লাড সুগার', 'লিপিড প্রোফাইল', 'ক্রিয়েটিনিন', 'থাইরয়েড (TSH)', 'ইউরিন R/E', 'ডেঙ্গু NS1',
  'ইসিজি (ECG)', 'এক্স-রে (বুক)', 'আল্ট্রাসনোগ্রাম (পেট)', 'ইকো কার্ডিওগ্রাম', 'সিটি স্ক্যান', 'MRI',
];

/** "৮০০–১,২০০ টাকা" / "৫০০ টাকা" / "" */
export function priceLabel(min: number | null, max: number | null, bn: (n: number) => string): string {
  const f = (n: number) => bn(n);
  if (min != null && max != null && max !== min) return `${f(min)}–${f(max)} টাকা`;
  const one = min ?? max;
  return one != null ? `${f(one)} টাকা` : '';
}

/** Text Google Maps searches for when no exact link is saved. */
export function mapQueryOf(f: { name: string; address?: string; area?: string; district_name?: string | null }): string {
  return [f.name, f.address, f.area, f.district_name, 'Bangladesh'].filter(Boolean).join(', ');
}

/** "lat,lng" inside a Google Maps link (…/@23.73,90.39,17z or ?q=23.73,90.39), if any. */
function coordsOf(url: string): string | null {
  const m = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || url.match(/[?&](?:q|query|ll)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/) || url.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  return m ? `${m[1]},${m[2]}` : null;
}

/** Link that opens Google Maps (app or site) at the place. */
export function mapOpenUrl(f: { name: string; address?: string; area?: string; district_name?: string | null; map_url?: string }): string {
  if (f.map_url && /^https?:\/\//.test(f.map_url)) return f.map_url;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQueryOf(f))}`;
}

/** Embeddable map (no API key needed). */
export function mapEmbedUrl(f: { name: string; address?: string; area?: string; district_name?: string | null; map_url?: string }): string {
  const c = f.map_url ? coordsOf(f.map_url) : null;
  return `https://maps.google.com/maps?q=${encodeURIComponent(c ?? mapQueryOf(f))}&z=16&output=embed`;
}
