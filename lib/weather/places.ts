import districts from './districts.json';
import upazilas from './upazilas.json';
import type { Place } from './types';

export interface District {
  id: string;
  name: string;
  en: string;
  div: string;
  /** সাইটের নিজের জেলা id */
  sid: number;
  lat: number;
  lng: number;
  xy: number[];
  rings: number[][];
}

export const DISTRICTS = districts as District[];
export const DISTRICT: Record<string, District> = Object.fromEntries(DISTRICTS.map((d) => [d.id, d]));
type Upazila = [bn: string, en: string, district: string, lat: number, lng: number, sid: number];
const UPAZILAS = upazilas as unknown as Upazila[];

/** মানচিত্রের মাপ: districts.json বানানোর সময়ের হিসাব, উল্টো করে */
const K = 1000 / 6.1;
const COS = Math.cos((23.7 * Math.PI) / 180);
export const toLatLng = (x: number, y: number): [number, number] => [26.65 - y / K, 88 + x / COS / K];

export const districtPlace = (d: District): Place => ({ id: `d:${d.id}`, name: d.name, sub: 'জেলা শহর', lat: d.lat, lng: d.lng, d: d.id });
const upazilaPlace = (u: Upazila): Place => ({ id: `u:${u[5]}`, name: u[0], sub: `উপজেলা, ${DISTRICT[u[2]].name}`, lat: u[3], lng: u[4], d: u[2] });

/** সাইটের বাকি অংশের মতোই, এলাকা জানা না থাকলে ময়মনসিংহ */
export const DEFAULT_PLACE = districtPlace(DISTRICT.mymensingh);

/** সদস্যের নিজের এলাকা: উপজেলা থাকলে উপজেলা, নইলে জেলা */
export function placeOfArea(upazilaId?: number | null, districtId?: number | null): Place | null {
  const u = upazilaId ? UPAZILAS.find((x) => x[5] === upazilaId) : undefined;
  if (u) return upazilaPlace(u);
  const d = districtId ? DISTRICTS.find((x) => x.sid === districtId) : undefined;
  return d ? districtPlace(d) : null;
}

const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFC')
    .replace(/\u09af\u09bc/g, '\u09df')
    .replace(/\u09a1\u09bc/g, '\u09dc')
    .replace(/\u09a2\u09bc/g, '\u09dd')
    .replace(/[\s'’().-]/g, '');

const INDEX = [
  ...DISTRICTS.map((d) => ({ key: [plain(d.name), plain(d.en)], w: 0, make: () => districtPlace(d) })),
  ...UPAZILAS.map((u) => ({ key: [plain(u[0]), plain(u[1])], w: 1, make: () => upazilaPlace(u) })),
];

/** জেলা আর উপজেলার নাম খোঁজা (বাংলা বা ইংরেজি), ফোনের ভেতরেই */
export function searchPlaces(q: string, limit = 8): Place[] {
  const s = plain(q);
  if (!s) return [];
  return INDEX.map((x) => ({ x, rank: x.key.some((k) => k === s) ? 0 : x.key.some((k) => k.startsWith(s)) ? 1 : x.key.some((k) => k.includes(s)) ? 2 : 9 }))
    .filter((r) => r.rank < 9)
    .sort((a, b) => a.rank - b.rank || a.x.w - b.x.w)
    .slice(0, limit)
    .map((r) => r.x.make());
}

export function km(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const p = Math.PI / 180;
  const h = Math.sin(((bLat - aLat) * p) / 2) ** 2 + Math.cos(aLat * p) * Math.cos(bLat * p) * Math.sin(((bLng - aLng) * p) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** GPS থেকে জায়গা। বিন্দুটা প্রায় ১ কিমি পর্যন্ত মোটা করে নেওয়া হয়, ঠিক অবস্থান কোথাও পাঠানো হয় না। দেশের বাইরে হলে null */
export function placeOfGps(lat: number, lng: number): Place | null {
  let best: Upazila | null = null;
  let far = 1e9;
  for (const u of UPAZILAS) {
    const d = km(lat, lng, u[3], u[4]);
    if (d < far) {
      far = d;
      best = u;
    }
  }
  if (!best || far > 60) return null;
  return { id: 'gps', name: best[0], sub: `আপনার অবস্থানের কাছে, ${DISTRICT[best[2]].name}`, lat: Math.round(lat * 100) / 100, lng: Math.round(lng * 100) / 100, d: best[2] };
}
