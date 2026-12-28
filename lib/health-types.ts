import { areaBn } from './health-area-bn';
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
  /** 'admin' (added/checked by the admin) or 'dghs_registry' (imported, not checked) — schema-v29. */
  source?: string;
  /** Registry facility type, e.g. "Upazila Health Complex" (registry rows only). */
  registry_type?: string;
  name_en?: string;
  upazila?: string;
  /** Approximate neighbourhood from OpenStreetMap place names (registry rows; schema-v30). */
  approx_area?: string | null;
  /** ইউনিয়ন name (Bangla where matched; schema-v31). */
  union_bn?: string;
  district_name?: string | null;
  division_id?: number | null;
  division_name?: string | null;
  is_demo?: boolean;
}

export const REGISTRY_SOURCE = 'dghs_registry';

/** Bangla names for the registry's facility types (others are shown as written). */
const REGISTRY_TYPE_BN: Record<string, string> = {
  'Community Clinic': 'কমিউনিটি ক্লিনিক',
  'Consultancy & Diagnostic Center': 'ডায়াগনস্টিক সেন্টার',
  'Private Hospital / Clinic': 'বেসরকারি হাসপাতাল / ক্লিনিক',
  'NGO Hospital/Clinic': 'এনজিও হাসপাতাল / ক্লিনিক',
  'Union Health Center': 'ইউনিয়ন স্বাস্থ্য কেন্দ্র',
  'Union Health Sub Center': 'ইউনিয়ন উপস্বাস্থ্য কেন্দ্র',
  'Union Health & Family Welfare Center (UH&FWC)': 'ইউনিয়ন স্বাস্থ্য ও পরিবার কল্যাণ কেন্দ্র',
  'Upazila Health Complex': 'উপজেলা স্বাস্থ্য কমপ্লেক্স',
  'District/General Hospital': 'জেলা / জেনারেল হাসপাতাল',
  'Medical College Hospital': 'মেডিকেল কলেজ হাসপাতাল',
  'Maternal & Child Welfare Centre (MCWC)': 'মা ও শিশু কল্যাণ কেন্দ্র',
  'Blood Bank': 'ব্লাড ব্যাংক',
  'Specialized Hospital': 'বিশেষায়িত হাসপাতাল',
  'Postgraduate Institute & Hospital': 'স্নাতকোত্তর ইনস্টিটিউট ও হাসপাতাল',
  'Combined Military Hospital': 'সম্মিলিত সামরিক হাসপাতাল (সিএমএইচ)',
  'Chest Disease Hospital': 'বক্ষব্যাধি হাসপাতাল',
  'Chest Disease Clinic': 'বক্ষব্যাধি ক্লিনিক',
  'Jail Hospital': 'কারা হাসপাতাল',
  'Trauma Center': 'ট্রমা সেন্টার',
  'Urban Dispensary': 'নগর ডিসপেনসারি',
  'Urban Primary Health Care Center': 'নগর প্রাথমিক স্বাস্থ্য কেন্দ্র',
  'Infectious Disease Hospital': 'সংক্রামক ব্যাধি হাসপাতাল',
  'School Health Clinic': 'স্কুল হেলথ ক্লিনিক',
  'Family Planning Clinic': 'পরিবার পরিকল্পনা ক্লিনিক',
  '10-bed Hospital': '১০ শয্যার হাসপাতাল',
  '20-bed Hospital': '২০ শয্যার হাসপাতাল',
  '31-bed Hospital': '৩১ শয্যার হাসপাতাল',
  '50-bed Hospital': '৫০ শয্যার হাসপাতাল',
  '25-bed Hospital': '২৫ শয্যার হাসপাতাল',
  '30-bed Hospital': '৩০ শয্যার হাসপাতাল',
  'City Corporation / Municipality Hospital': 'সিটি কর্পোরেশন / পৌরসভা হাসপাতাল',
  'Dental College Hospital': 'ডেন্টাল কলেজ হাসপাতাল',
  'General Hospital (Non District Hospital)': 'জেনারেল হাসপাতাল',
  'Hospital of Alternative Medicine': 'বিকল্প চিকিৎসা হাসপাতাল',
  'Leprosy Hospital': 'কুষ্ঠ হাসপাতাল',
  'Medical University': 'মেডিকেল বিশ্ববিদ্যালয়',
  'Other Hospital': 'অন্যান্য হাসপাতাল',
  'Special Purpose Hospital': 'বিশেষ হাসপাতাল',
  'Specialized Health Center': 'বিশেষায়িত স্বাস্থ্য কেন্দ্র',
};

/**
 * Registry phone numbers that are placeholders, not real contacts
 * (01700000000, 0000000, 01711111111, too short …) are hidden on the site.
 * The registry value itself stays in the database.
 */
export function cleanRegistryPhone(phone: string): string {
  const keep = (phone || '')
    .split(/[,/;]/)
    .map((p) => p.trim())
    .filter((p) => {
      let d = p.replace(/[^0-9]/g, '');
      if (d.startsWith('880')) d = '0' + d.slice(3);
      if (d.length < 5 || d.length > 13) return false;
      if (/^0?1[3-9]?0{6,}$/.test(d) || /(\d)\1{6,}/.test(d)) return false; // 01700000000, 01711111111
      if (d.startsWith('01') && d.length !== 11) return false; // malformed mobile number
      return true;
    });
  return keep.join(', ');
}
export const registryTypeBn = (t?: string) => (t ? REGISTRY_TYPE_BN[t] ?? t : '');
export const isRegistry = (f: { source?: string }) => f.source === REGISTRY_SOURCE;

/** Doctors taken from published lists (DGHS heads, hospitals' own doctor pages) — not checked by the admin. */
export const DOCTOR_LIST_SOURCE = 'public_list';
export const isListedDoctor = (d: { source?: string }) => d.source === DOCTOR_LIST_SOURCE;

/** One page of listed (not checked) doctors, paged on the server. */
/** A hospital / clinic / diagnostic where listed doctors sit, with how many. */
export interface DoctorFacility {
  id: number;
  name: string;
  kind: string;
  govt: boolean;
  area: string;
  district_name: string | null;
  n: number;
}

export interface DoctorListPage {
  rows: HealthDoctor[];
  total: number;
}

/** A price from a published list (not checked by us): see lib/test-prices.ts. */
export interface ListedTest {
  id: number;
  name: string;
  /** A standard name for about 50 common tests, so the same test lines up across centres. */
  common_name: string | null;
  category: string;
  price: number;
  offer_price: number | null;
  facility_id: number;
  facility_name: string;
  facility_type: string;
  govt: boolean;
  address: string;
  district_name: string | null;
  source: string;
  source_url: string;
  updated: string | null;
  collected: string;
  /** admin's own check / correction (see lib/health-overrides.ts) */
  verified_at?: string | null;
  edited?: boolean;
}

export interface TestPricePage {
  rows: ListedTest[];
  total: number;
  categories: { code: string; bn: string; n: number }[];
  facilities: { id: number; name: string; type: string; n: number }[];
  collected: string;
}

/** The same test at every centre that publishes its price, cheapest first. */
export interface TestComparePage {
  rows: { id: number; name: string; price: number; full_price: number; facility_name: string; district_name: string | null; source_url: string }[];
  collected: string;
}

/** Tests people ask about most, with the standard name used in data/test-prices.json. */
export const COMPARE_TESTS: { name: string; bn: string }[] = [
  { name: 'Complete Blood Count (CBC)', bn: 'CBC' },
  { name: 'Dengue NS1 Antigen', bn: 'ডেঙ্গু NS1' },
  { name: 'Fasting Blood Sugar (FBS)', bn: 'খালি পেটে সুগার' },
  { name: 'HbA1c', bn: 'HbA1c (ডায়াবেটিস)' },
  { name: 'Lipid Profile', bn: 'লিপিড প্রোফাইল' },
  { name: 'Serum Creatinine', bn: 'ক্রিয়েটিনিন (কিডনি)' },
  { name: 'SGPT (ALT)', bn: 'SGPT (লিভার)' },
  { name: 'TSH', bn: 'থাইরয়েড (TSH)' },
  { name: 'Urine R/M/E', bn: 'ইউরিন R/E' },
  { name: 'ECG', bn: 'ইসিজি' },
  { name: 'Echocardiogram', bn: 'ইকো' },
  { name: 'X-Ray Chest P/A View', bn: 'বুকের এক্স-রে' },
  { name: 'Vitamin D (25-OH)', bn: 'ভিটামিন ডি' },
  { name: 'CT Scan of Brain', bn: 'মাথার সিটি স্ক্যান' },
];

/** One pharmacy from OpenStreetMap (data/pharmacies.json), not checked by us. */
export interface ListedPharmacy {
  id: number;
  name: string;
  alt_name: string | null;
  type: string;
  chain: string | null;
  district_name: string | null;
  upazila: string | null;
  union: string | null;
  address: string | null;
  lat: number;
  lng: number;
  source_url: string;
  verified_at?: string | null;
  edited?: boolean;
}

export interface PharmacyPage {
  rows: ListedPharmacy[];
  total: number;
  types: { code: string; bn: string; n: number }[];
  /** Upazila / থানা choices, only when a district is chosen. */
  upazilas: { name: string; n: number }[];
  snapshot: string;
  collected: string;
}

/** One page of DGHS registry facilities (server-side paging). */
export interface RegistryPage {
  rows: HealthFacility[];
  total: number;
  page: number;
  pages: number;
  /** Count per hospital filter group for the same place + search. */
  type_counts?: Partial<Record<FacilityType, number>>;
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
  /** schema-v31: 'admin' (checked) or 'public_list' (from a published list). */
  source?: string;
  designation?: string;
  organization?: string;
  /** Where the doctor mainly works, as the list gives it. */
  workplace?: string;
  /** The hospital / branch name as the list gives it. */
  branch_name?: string;
  source_url?: string;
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
  /** How many DGHS registry facilities exist (paged separately via /api/health-services/registry). */
  registry_total?: number;
  /** How many listed (not checked) doctors exist (paged via /api/health-services/doctors). */
  doctor_list_total?: number;
  /** How many published test prices exist (paged via /api/health-services/test-prices). */
  test_list_total?: number;
  /** How many listed (not checked) pharmacies exist (paged via /api/health-services/pharmacies). */
  pharmacy_list_total?: number;
  /** Every বিভাগ / জেলা, sent when registry rows exist so all places can be picked. */
  geo?: { divisions: { id: number; name: string }[]; districts: { id: number; name: string; division_id: number }[] };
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

/** The place line on a facility card: a typed address comes first, then the
 *  approximate OpenStreetMap area, the registry area and the district. */
export function facilityPlace(f: { address?: string; approx_area?: string | null; union_bn?: string; area?: string; district_name?: string | null }): { text: string; approx: boolean } {
  const addr = (f.address ?? '').trim();
  const approx = !addr && Boolean(f.approx_area && f.approx_area.trim());
  const parts = addr ? [addr, f.district_name] : [approx ? f.approx_area : null, f.union_bn ? `${f.union_bn} ইউনিয়ন` : null, areaBn(f.area ?? '') ?? f.area, f.district_name];
  const seen = new Set<string>();
  const text = parts
    .map((x) => (x ?? '').trim())
    .filter((x) => x && !seen.has(x) && (seen.add(x), true))
    .join(', ');
  return { text, approx };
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
