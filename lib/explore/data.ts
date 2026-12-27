import placesJson from './places.json';
import districtsJson from './districts.json';

/**
 * ভ্রমণ পাঠাগার — the places ("books") and districts ("shelves").
 * places.json / districts.json are built by scripts/explore/build.py; edit places.src.txt, not the JSON.
 */
export type Kind = 'sea' | 'island' | 'hill' | 'waterfall' | 'haor' | 'river' | 'forest' | 'tea' | 'heritage' | 'faith' | 'museum' | 'park';
export type DivisionId = 'dhaka' | 'chattogram' | 'sylhet' | 'mymensingh' | 'rangpur' | 'rajshahi' | 'khulna' | 'barishal';

export interface Place {
  id: string;
  name: string;
  /** district id */
  d: string;
  kind: Kind;
  lat: number;
  lng: number;
  /** true = the nearest town/upazila centre, not the exact spot */
  approx: boolean;
  /** title of the Bangla Wikipedia article read live into the book */
  wiki: string;
  about: string;
}

export interface District {
  id: string;
  name: string;
  div: DivisionId;
  lat: number;
  lng: number;
  /** town and border rings in map units (0–705 × 0–970, y down) */
  xy: [number, number];
  rings: number[][];
}

export const MAP_W = 705;
export const MAP_H = 970;

export const PLACES = placesJson as Place[];
export const DISTRICTS = districtsJson as unknown as District[];
export const PLACE: Record<string, Place> = Object.fromEntries(PLACES.map((p) => [p.id, p]));
export const DISTRICT: Record<string, District> = Object.fromEntries(DISTRICTS.map((d) => [d.id, d]));

export const DIVISIONS: { id: DivisionId; name: string; color: string }[] = [
  { id: 'rangpur', name: 'রংপুর', color: '#60a5fa' },
  { id: 'mymensingh', name: 'ময়মনসিংহ', color: '#a78bfa' },
  { id: 'sylhet', name: 'সিলেট', color: '#34d399' },
  { id: 'chattogram', name: 'চট্টগ্রাম', color: '#22d3ee' },
  { id: 'barishal', name: 'বরিশাল', color: '#2dd4bf' },
  { id: 'khulna', name: 'খুলনা', color: '#4ade80' },
  { id: 'dhaka', name: 'ঢাকা', color: '#f59e0b' },
  { id: 'rajshahi', name: 'রাজশাহী', color: '#fb7185' },
];

export const KINDS: Record<Kind, { name: string; emoji: string; color: string }> = {
  sea: { name: 'সমুদ্র', emoji: '🏖️', color: '#0284c7' },
  island: { name: 'দ্বীপ ও চর', emoji: '🏝️', color: '#0d9488' },
  hill: { name: 'পাহাড়', emoji: '⛰️', color: '#047857' },
  waterfall: { name: 'ঝর্ণা', emoji: '💦', color: '#2563eb' },
  haor: { name: 'হাওর ও বিল', emoji: '🛶', color: '#0e7490' },
  river: { name: 'নদী ও লেক', emoji: '🌊', color: '#4f46e5' },
  forest: { name: 'বন', emoji: '🌳', color: '#166534' },
  tea: { name: 'চা বাগান', emoji: '🍃', color: '#4d7c0f' },
  heritage: { name: 'ঐতিহাসিক', emoji: '🏰', color: '#b45309' },
  faith: { name: 'মসজিদ ও মন্দির', emoji: '🕌', color: '#7c3aed' },
  museum: { name: 'জাদুঘর', emoji: '🏛️', color: '#be185d' },
  park: { name: 'পার্ক ও উদ্যান', emoji: '🌺', color: '#c2410c' },
};

export const placesOf = (district: string) => PLACES.filter((p) => p.d === district);
export const whereOf = (p: Place) => DISTRICT[p.d].name;
/** Search by name (not a pin), so an approximate point never sends anyone to the wrong spot. */
export const mapLink = (p: Place) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name}, ${whereOf(p)}, বাংলাদেশ`)}`;
