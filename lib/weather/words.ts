/** সংখ্যা থেকে সহজ বাংলা: অবস্থা, সাবধানের কথা, দিনের কাজের পরামর্শ */
import { bnNum } from '../time';
import { clock, dayName, dayStart, hourOf, part } from './time';
import type { Air, Forecast, HourWx, OfficialAlert } from './types';

type N = number | null;
export const n0 = (v: N, unit = '') => (v == null ? '—' : `${bnNum(Math.round(v) === 0 ? 0 : Math.round(v))}${unit}`);
export const n1 = (v: N, unit = '') => (v == null ? '—' : `${bnNum((Math.round(v * 10) / 10).toString())}${unit}`);
export const deg = (v: N) => n0(v, '°');

export type Sky = 'clear' | 'cloud' | 'fog' | 'rain' | 'storm';

/** WMO আবহাওয়া কোড → কথা ও ছবি */
export function sky(code: number, day = true): { text: string; icon: string; kind: Sky } {
  if (code <= 0) return { text: 'পরিষ্কার আকাশ', icon: day ? '☀️' : '🌙', kind: 'clear' };
  if (code === 1) return { text: 'প্রায় পরিষ্কার', icon: day ? '🌤️' : '🌙', kind: 'clear' };
  if (code === 2) return { text: 'আংশিক মেঘলা', icon: day ? '⛅' : '☁️', kind: 'cloud' };
  if (code === 3) return { text: 'মেঘলা', icon: '☁️', kind: 'cloud' };
  if (code === 45 || code === 48) return { text: 'কুয়াশা', icon: '🌫️', kind: 'fog' };
  if (code >= 51 && code <= 57) return { text: 'গুঁড়ি গুঁড়ি বৃষ্টি', icon: '🌦️', kind: 'rain' };
  if (code === 61 || code === 80) return { text: 'হালকা বৃষ্টি', icon: '🌦️', kind: 'rain' };
  if (code === 65 || code === 67 || code === 82) return { text: 'ভারী বৃষ্টি', icon: '🌧️', kind: 'rain' };
  if (code >= 95) return { text: code === 96 || code === 99 ? 'বজ্রঝড়, শিলা পড়তে পারে' : 'বজ্রসহ বৃষ্টি', icon: '⛈️', kind: 'storm' };
  if (code >= 71 && code <= 77) return { text: 'তুষার', icon: '🌨️', kind: 'rain' };
  return { text: 'বৃষ্টি', icon: '🌧️', kind: 'rain' };
}

const DIR = ['উত্তর', 'উত্তর-পূর্ব', 'পূর্ব', 'দক্ষিণ-পূর্ব', 'দক্ষিণ', 'দক্ষিণ-পশ্চিম', 'পশ্চিম', 'উত্তর-পশ্চিম'];
export const windFrom = (d: N) => (d == null ? '' : `${DIR[Math.round(d / 45) % 8]} দিক থেকে`);

export function visText(m: N): string {
  if (m == null) return 'জানা নেই';
  return m < 1000 ? `${bnNum(Math.round(m / 50) * 50)} মিটার` : `${n0(m / 1000)} কিমি`;
}
export const uvText = (u: N) => (u == null ? '' : u < 3 ? 'কম' : u < 6 ? 'মাঝারি' : u < 8 ? 'বেশি' : u < 11 ? 'খুব বেশি' : 'চরম');

export interface AqiBand {
  max: number;
  name: string;
  tone: Tone;
  advice: string;
}
export type Tone = 'green' | 'amber' | 'orange' | 'red' | 'violet' | 'blue' | 'slate';
export const AQI: AqiBand[] = [
  { max: 50, name: 'ভালো', tone: 'green', advice: 'বাইরে থাকতে কোনো বাধা নেই।' },
  { max: 100, name: 'মাঝারি', tone: 'amber', advice: 'বেশির ভাগ মানুষের জন্য ঠিক আছে। ধুলায় যাদের খুব কষ্ট হয়, তারা একটু খেয়াল রাখুন।' },
  { max: 150, name: 'সংবেদনশীলদের জন্য অস্বাস্থ্যকর', tone: 'orange', advice: 'শিশু, বয়স্ক আর শ্বাসকষ্ট আছে এমন মানুষ বাইরে বেশি পরিশ্রম কমান।' },
  { max: 200, name: 'অস্বাস্থ্যকর', tone: 'red', advice: 'বাইরে গেলে ভালো মাস্ক পরুন, বাইরে ব্যায়াম কমান।' },
  { max: 300, name: 'খুব অস্বাস্থ্যকর', tone: 'violet', advice: 'দরকার ছাড়া বাইরে কম থাকুন, জানালা বন্ধ রাখুন, বাইরে মাস্ক পরুন।' },
  { max: 9999, name: 'দুর্যোগপূর্ণ', tone: 'violet', advice: 'ঘরে থাকুন, জানালা বন্ধ রাখুন। বাইরে যেতেই হলে ভালো মাস্ক পরুন।' },
];
export const aqiBand = (v: number) => AQI.find((b) => v <= b.max) ?? AQI[AQI.length - 1];

export const SEVERITY: Record<OfficialAlert['severity'], { name: string; tone: Tone }> = {
  Extreme: { name: 'চরম', tone: 'red' },
  Severe: { name: 'তীব্র', tone: 'red' },
  Moderate: { name: 'মাঝারি', tone: 'amber' },
  Minor: { name: 'কম', tone: 'blue' },
  Unknown: { name: 'মাত্রা জানা যায়নি', tone: 'amber' },
};

/* ---------- বৃষ্টি কখন ---------- */

const wet = (h: HourWx) => (h.r ?? 0) >= 0.2 && (h.pp == null || h.pp >= 35);

export function rainLine(f: Forecast): string {
  const hs = f.hours.slice(0, 24);
  const i = hs.findIndex(wet);
  if (i < 0) {
    const top = Math.max(...hs.map((h) => h.pp ?? 0));
    return top >= 30 ? `আগামী ২৪ ঘণ্টায় বৃষ্টির সম্ভাবনা কম, সবচেয়ে বেশি ${bnNum(top)}%।` : 'আগামী ২৪ ঘণ্টায় বৃষ্টির সম্ভাবনা নেই বললেই চলে।';
  }
  let e = i;
  while (e + 1 < hs.length && (wet(hs[e + 1]) || (e + 2 < hs.length && wet(hs[e + 2])))) e++;
  const mm = hs.slice(i, e + 1).reduce((s, h) => s + (h.r ?? 0), 0);
  const heavy = mm >= 44 ? 'ভারী বৃষ্টি' : mm >= 11 ? 'মাঝারি বৃষ্টি' : 'হালকা বৃষ্টি';
  const stop = hs[e].at + 3600e3;
  const stopDay = dayStart(stop) === dayStart(hs[i].at) ? '' : `${dayName(stop, f.asOf)} `;
  const end = e >= hs.length - 1 ? 'তারপর থেমে থেমে চলতে পারে' : `চলতে পারে ${stopDay}${clock(stop)} পর্যন্ত`;
  if (i === 0) return `এখন ${heavy}র সময়, ${end}।`;
  return `${dayName(hs[i].at, f.asOf)} ${clock(hs[i].at)}র দিকে ${heavy} নামতে পারে, ${end}।`;
}

/* ---------- সাবধানের কথা (আমাদের হিসাব, সরকারি সতর্কতা নয়) ---------- */

export interface Heed {
  key: string;
  icon: string;
  tone: Tone;
  title: string;
  text: string;
}

/**
 * পূর্বাভাসের সংখ্যা থেকে। তাপপ্রবাহ, শৈত্যপ্রবাহ আর ভারী বৃষ্টির সীমা আবহাওয়া অধিদপ্তরের:
 * গরম ৩৬/৩৮/৪০/৪২°, শীত ১০/৮/৬/৪°, বৃষ্টি ৪৪/৮৮ মিমি। তবে "প্রবাহ" ঘোষণা করে শুধু অধিদপ্তর।
 */
export function heeds(f: Forecast, air: Air | null): Heed[] {
  const out: Heed[] = [];
  const day = f.hours.slice(0, 24);
  const storm = day.find((h) => h.code >= 95);
  if (storm)
    out.push({ key: 'storm', icon: '⚡', tone: 'red', title: `${dayName(storm.at, f.asOf)} ${clock(storm.at)}র দিকে বজ্রপাত হতে পারে`, text: 'মেঘ ডাকলে মাঠ, পুকুর, নৌকা আর উঁচু গাছ থেকে সরে পাকা ঘরে যান। শেষ ডাকের পর ৩০ মিনিট ভেতরে থাকুন।' });
  const soon = f.days.slice(0, 3);
  const wetDay = soon.reduce<(typeof soon)[number] | null>((a, d) => ((d.r ?? 0) > (a?.r ?? 43.9) ? d : a), null);
  if (wetDay) {
    const very = (wetDay.r ?? 0) > 88;
    out.push({ key: 'rain', icon: '🌧️', tone: very ? 'red' : 'amber', title: `${dayName(wetDay.at, f.asOf)} ${very ? 'অতি ভারী' : 'ভারী'} বৃষ্টি হতে পারে, প্রায় ${n0(wetDay.r)} মিমি`, text: 'নিচু জায়গায় পানি জমতে পারে। পাহাড়ি এলাকায় ঢালের নিচে থাকলে ভূমিধসের দিকে খেয়াল রাখুন।' });
  }
  const gust = Math.max(0, ...day.map((h) => h.gust ?? 0));
  if (gust >= 50) out.push({ key: 'gust', icon: '💨', tone: gust >= 75 ? 'red' : 'amber', title: `দমকা হাওয়া ঘণ্টায় ${n0(gust)} কিমি পর্যন্ত`, text: 'টিন, সাইনবোর্ড আর ছাদের হালকা জিনিস বেঁধে রাখুন। ছোট নৌকায় নদী পার হওয়া এড়িয়ে চলুন।' });
  const fog = day.filter((h) => (h.vis != null && h.vis < 1000) || h.code === 45 || h.code === 48);
  if (fog.length) {
    const low = Math.min(...fog.map((h) => h.vis ?? 1000));
    out.push({ key: 'fog', icon: '🌫️', tone: low < 200 ? 'red' : 'amber', title: `${dayName(fog[0].at, f.asOf)} ${clock(fog[0].at)} থেকে ${low < 200 ? 'ঘন কুয়াশা' : 'কুয়াশা'} পড়তে পারে`, text: `${low < 1000 ? `দেখা যেতে পারে মাত্র ${visText(low)} পর্যন্ত। ` : ''}গাড়িতে হেডলাইট নিচু করে ধীরে চালান। লঞ্চ, ফেরি আর ফ্লাইট দেরি হতে পারে।` });
  }
  const cold = soon.reduce<(typeof soon)[number] | null>((a, d) => ((d.min ?? 99) < (a?.min ?? 10.05) ? d : a), null);
  if (cold) out.push({ key: 'cold', icon: '🧣', tone: (cold.min ?? 9) <= 6 ? 'red' : 'blue', title: `${dayName(cold.at, f.asOf)} তাপমাত্রা ${deg(cold.min)} পর্যন্ত নামতে পারে`, text: 'শিশু আর বয়স্কদের গরম কাপড়ে রাখুন। বন্ধ ঘরে কয়লা বা কাঠ জ্বালিয়ে ঘুমাবেন না, বিষাক্ত ধোঁয়ায় প্রাণ যেতে পারে।' });
  const hot = soon.reduce<(typeof soon)[number] | null>((a, d) => ((d.max ?? 0) > (a?.max ?? 35.95) ? d : a), null);
  const muggy = Math.max(0, ...day.map((h) => h.feels ?? 0));
  if (hot) out.push({ key: 'heat', icon: '🥵', tone: (hot.max ?? 0) >= 40 ? 'red' : 'amber', title: `${dayName(hot.at, f.asOf)} গরম ${deg(hot.max)} পর্যন্ত উঠতে পারে`, text: 'দুপুর ১২টা থেকে ৩টা রোদ এড়িয়ে চলুন, বারবার পানি খান। কারও ঘাম বন্ধ হয়ে গা খুব গরম হলে বা অজ্ঞান হলে ঠান্ডা করুন আর দ্রুত হাসপাতালে নিন।' });
  else if (muggy >= 41) out.push({ key: 'heat', icon: '🥵', tone: 'amber', title: `ভ্যাপসা গরম, গায়ে লাগবে ${deg(muggy)}র মতো`, text: 'বারবার পানি খান, ভারী কাজের ফাঁকে ছায়ায় বিশ্রাম নিন।' });
  if (air?.aqi != null && air.aqi > 150) out.push({ key: 'air', icon: '😷', tone: 'red', title: `বাতাস এখন ${aqiBand(air.aqi).name}`, text: aqiBand(air.aqi).advice });
  return out;
}

/* ---------- আজ কী করবেন ---------- */

export interface Tip {
  icon: string;
  name: string;
  verdict: string;
  why: string;
  good: 'yes' | 'mid' | 'no';
}

/** টানা ভালো ঘণ্টাগুলো: "সকাল ৯টা থেকে দুপুর ২টা" */
export function span(hours: HourWx[], ok: (h: HourWx) => boolean, least = 2): { from: number; to: number } | null {
  let best: { from: number; to: number } | null = null;
  let s = -1;
  for (let i = 0; i <= hours.length; i++) {
    const good = i < hours.length && ok(hours[i]);
    if (good && s < 0) s = i;
    if (!good && s >= 0) {
      if (i - s >= least && (!best || i - s > (best.to - best.from) / 3600e3)) best = { from: hours[s].at, to: hours[i - 1].at + 3600e3 };
      s = -1;
    }
  }
  return best;
}
const spanText = (x: { from: number; to: number }) => `${clock(x.from)} থেকে ${clock(x.to)}`;
const dry = (h: HourWx) => (h.r ?? 0) < 0.1 && (h.pp ?? 0) < 35 && h.code < 51;

/** আজকের বাকি সময়; সন্ধ্যার পর হলে কাল */
export function workDay(f: Forecast): { hours: HourWx[]; name: string } {
  const today = dayStart(f.asOf);
  const left = f.hours.filter((h) => dayStart(h.at) === today && h.day);
  if (left.length >= 3) return { hours: left, name: 'আজ' };
  return { hours: f.hours.filter((h) => dayStart(h.at) === today + 24 * 3600e3 && h.day), name: 'কাল' };
}

/** warned: এই জেলায় সরকারি সতর্কতা চালু; তখন যাত্রা নিয়ে নিজেদের হিসাবে আশ্বাস দিই না */
export function tips(f: Forecast, air: Air | null, warned = false): { name: string; list: Tip[] } {
  const { hours, name } = workDay(f);
  if (!hours.length) return { name, list: [] };
  const list: Tip[] = [];
  const wetH = hours.filter((h) => !dry(h));
  const top = Math.max(0, ...hours.map((h) => h.pp ?? ((h.r ?? 0) > 0.1 ? 70 : 0)));
  list.push(
    top >= 60 ? { icon: '☂️', name: 'ছাতা', verdict: 'সঙ্গে নিন', why: `বৃষ্টির সম্ভাবনা ${bnNum(top)}% পর্যন্ত`, good: 'no' } : top >= 35 ? { icon: '☂️', name: 'ছাতা', verdict: 'রাখলে ভালো', why: `বৃষ্টির সম্ভাবনা ${bnNum(top)}% পর্যন্ত`, good: 'mid' } : { icon: '☂️', name: 'ছাতা', verdict: 'লাগবে না', why: 'দিনের বেলা বৃষ্টির সম্ভাবনা কম', good: 'yes' }
  );
  const wash = span(hours, (h) => dry(h) && (h.rh ?? 100) <= 72 && h.code <= 2, 3);
  list.push(wash ? { icon: '👕', name: 'কাপড় শুকানো', verdict: 'ভালো', why: spanText(wash), good: 'yes' } : { icon: '👕', name: 'কাপড় শুকানো', verdict: wetH.length ? 'ভেতরে শুকান' : 'সময় লাগবে', why: wetH.length ? 'বৃষ্টি নামতে পারে' : 'রোদ কম বা বাতাস ভেজা', good: wetH.length ? 'no' : 'mid' });
  const bad = air?.aqi != null && air.aqi > 150;
  const walk = span(f.hours.slice(0, 26).filter((h) => hourOf(h.at) >= 5 && hourOf(h.at) <= 21), (h) => dry(h) && (h.feels ?? h.t ?? 40) <= 33 && (h.feels ?? h.t ?? 0) >= 12 && (h.vis ?? 9999) >= 500, 1);
  list.push(bad ? { icon: '🏃', name: 'হাঁটা, খেলা', verdict: 'ঘরে করুন', why: `বাতাস ${aqiBand(air!.aqi!).name}`, good: 'no' } : walk ? { icon: '🏃', name: 'হাঁটা, খেলা', verdict: 'ভালো', why: `${dayName(walk.from, f.asOf)} ${spanText(walk)}`, good: 'yes' } : { icon: '🏃', name: 'হাঁটা, খেলা', verdict: 'সাবধানে', why: 'গরম, বৃষ্টি বা কুয়াশা আছে', good: 'mid' });
  const uv = Math.max(0, ...hours.map((h) => h.uv ?? 0));
  if (uv > 0) {
    const strong = span(hours, (h) => (h.uv ?? 0) >= 6, 1);
    list.push({ icon: '🧢', name: 'রোদ', verdict: strong ? 'মাথা ঢাকুন' : 'সহনীয়', why: strong ? `কড়া রোদ ${spanText(strong)}` : `অতিবেগুনি রশ্মি ${uvText(uv)}`, good: strong ? 'mid' : 'yes' });
  }
  const fog = f.hours.slice(0, 24).some((h) => (h.vis != null && h.vis < 500) || h.code === 45);
  const rough = f.hours.slice(0, 24).some((h) => h.code >= 95 || (h.gust ?? 0) >= 50);
  list.push(warned ? { icon: '⛴️', name: 'লঞ্চ, ফেরি, মহাসড়ক', verdict: 'আগে সতর্কতা দেখুন', why: 'আপনার এলাকায় সরকারি সতর্কতা চালু আছে', good: 'no' } : fog || rough ? { icon: '⛴️', name: 'লঞ্চ, ফেরি, মহাসড়ক', verdict: 'খোঁজ নিয়ে বেরোন', why: fog ? 'কুয়াশায় দেরি হতে পারে' : 'ঝড়ো হাওয়া বা বজ্রপাতের ভয়', good: 'no' } : { icon: '⛴️', name: 'লঞ্চ, ফেরি, মহাসড়ক', verdict: 'বাধা দেখছি না', why: 'ঝড় বা ঘন কুয়াশার আভাস নেই', good: 'yes' });
  return { name, list };
}

/* ---------- কৃষকের জন্য ---------- */

export function farm(f: Forecast) {
  const days = f.days.slice(0, 3);
  const rain = days.reduce((s, d) => s + (d.r ?? 0), 0);
  const known = days.length === 3 && days.every((d) => d.et0 != null);
  const et0 = known ? days.reduce((s, d) => s + (d.et0 ?? 0), 0) : null;
  const { hours, name } = workDay(f);
  const idx = new Map(f.hours.map((h, i) => [h.at, i]));
  // স্প্রে: বাতাস কম, তীব্র গরম নয়, আর পরের ৪ ঘণ্টায় বৃষ্টি নেই
  const spray = span(hours, (h) => (h.ws ?? 99) <= 15 && (h.t ?? 40) <= 33 && f.hours.slice(idx.get(h.at)!, idx.get(h.at)! + 5).every(dry), 1);
  const drying = span(hours, (h) => dry(h) && (h.rh ?? 100) <= 65 && h.code <= 2, 3);
  const soil = f.hours[0]?.soil ?? null;
  return { rain, et0, spray: spray && spanText(spray), drying: drying && spanText(drying), name, soil };
}

/** শোনার ও পাঠানোর জন্য ছোট সারকথা */
export function summary(place: string, f: Forecast, air: Air | null): string {
  const d = f.days[0];
  const range = f.src === 'open-meteo' && d ? ` আজ সর্বোচ্চ ${deg(d.max)}, সর্বনিম্ন ${deg(d.min)}।` : '';
  return `${place}: এখন ${deg(f.now.t)}, ${sky(f.now.code, f.now.day).text}।${range} ${rainLine(f)}${air?.aqi != null ? ` বাতাসের মান ${bnNum(air.aqi)}, ${aqiBand(air.aqi).name}।` : ''}`;
}
export { part };
