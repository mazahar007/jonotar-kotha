/** বাংলাদেশের ঘড়ি (UTC+6, সারা বছর একই) আর সূর্য-চাঁদের হিসাব */
import { bnNum } from '../time';

const H = 3600e3;
const DAY = 24 * H;
const OFF = 6 * H;
const local = (ms: number) => new Date(ms + OFF);

export const dayStart = (ms: number) => Math.floor((ms + OFF) / DAY) * DAY - OFF;
export const hourOf = (ms: number) => local(ms).getUTCHours();

export const WEEK = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
const MONTH = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];

export function part(h: number): string {
  return h < 4 ? 'রাত' : h < 6 ? 'ভোর' : h < 12 ? 'সকাল' : h < 15 ? 'দুপুর' : h < 18 ? 'বিকাল' : h < 20 ? 'সন্ধ্যা' : 'রাত';
}
/** "বিকাল ৪টা", "সকাল ৬:৪২" */
export function clock(ms: number): string {
  const d = local(ms);
  const h = d.getUTCHours();
  const m = d.getUTCMinutes();
  return `${part(h)} ${bnNum(h % 12 || 12)}${m ? `:${bnNum(String(m).padStart(2, '0'))}` : 'টা'}`;
}
export const dateBn = (ms: number) => `${bnNum(local(ms).getUTCDate())} ${MONTH[local(ms).getUTCMonth()]}`;
export const weekday = (ms: number) => WEEK[local(ms).getUTCDay()];

/** "আজ", "কাল", "বুধবার" */
export function dayName(ms: number, now: number): string {
  const n = Math.round((dayStart(ms) - dayStart(now)) / DAY);
  return n === 0 ? 'আজ' : n === 1 ? 'কাল' : n === -1 ? 'গতকাল' : weekday(ms);
}
/** "আজ বিকাল ৪টা" / "১ অক্টোবর সন্ধ্যা ৬টা" */
export function whenBn(ms: number, now: number): string {
  const n = Math.round((dayStart(ms) - dayStart(now)) / DAY);
  return `${n === 0 || n === 1 || n === -1 ? dayName(ms, now) : dateBn(ms)} ${clock(ms)}`;
}

/** সূর্যোদয় ও সূর্যাস্ত (NOAA-র সহজ সূত্র, ভুল এক-দুই মিনিটের মধ্যে) */
export function sunTimes(day: number, lat: number, lng: number): { rise: number; set: number } {
  const rad = Math.PI / 180;
  const noonUtc = day + OFF + 6 * H; // ওই তারিখের UTC দুপুর
  const n = Math.round((noonUtc - Date.UTC(2000, 0, 1, 12)) / DAY);
  const J = n - lng / 360;
  const M = (357.5291 + 0.98560028 * J) % 360;
  const C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
  const L = (M + C + 180 + 102.9372) % 360;
  const transit = J + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad);
  const dec = Math.asin(Math.sin(L * rad) * Math.sin(23.44 * rad));
  const w = Math.acos((Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec))) / rad;
  const ms = (j: number) => Date.UTC(2000, 0, 1, 12) + j * DAY;
  return { rise: ms(transit - w / 360), set: ms(transit + w / 360) };
}

/** চাঁদের বয়স ০–১ (০ = অমাবস্যা, ০.৫ = পূর্ণিমা), গড় চান্দ্রমাস ধরে */
export function moon(ms: number): { age: number; name: string; lit: number } {
  const syn = 29.530588853 * DAY;
  const age = (((ms - Date.UTC(2000, 0, 6, 18, 14)) % syn) + syn) % syn / syn;
  const name = age < 0.03 || age > 0.97 ? 'অমাবস্যা' : age < 0.22 ? 'বাড়ন্ত সরু চাঁদ' : age < 0.28 ? 'বাড়ন্ত আধখানা চাঁদ' : age < 0.47 ? 'বাড়ন্ত চাঁদ' : age < 0.53 ? 'পূর্ণিমা' : age < 0.72 ? 'ক্ষয়ে আসা চাঁদ' : age < 0.78 ? 'শেষ আধখানা চাঁদ' : 'ক্ষয়ে আসা সরু চাঁদ';
  return { age, name, lit: Math.round(((1 - Math.cos(2 * Math.PI * age)) / 2) * 100) };
}

/** সূর্য আকাশের কোথায়: উচ্চতা আর উত্তর থেকে ঘড়ির কাঁটার দিকে কোণ, রেডিয়ানে (ভুল আধা ডিগ্রির মধ্যে) */
export function sunAt(ms: number, lat: number, lng: number): { alt: number; az: number } {
  const rad = Math.PI / 180;
  const n = (ms - Date.UTC(2000, 0, 1, 12)) / DAY;
  const M = (357.5291 + 0.98560028 * n) * rad;
  const L = (280.459 + 0.98564736 * n) * rad + (1.915 * Math.sin(M) + 0.02 * Math.sin(2 * M)) * rad;
  const e = 23.44 * rad;
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const ha = (280.46061837 + 360.98564737 * n + lng) * rad - ra;
  const p = lat * rad;
  const alt = Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(p) - Math.sin(p) * Math.cos(ha));
  return { alt, az: (az + 2 * Math.PI) % (2 * Math.PI) };
}
/** চাঁদ মোটামুটি কোথায়: তার বয়স যত, সূর্যের তত পেছনে। ছবি আঁকার জন্য, মাপার জন্য নয়। */
export function moonAt(ms: number, lat: number, lng: number): { alt: number; az: number; age: number } {
  const { age } = moon(ms);
  return { ...sunAt(ms - age * DAY, lat, lng), age };
}
