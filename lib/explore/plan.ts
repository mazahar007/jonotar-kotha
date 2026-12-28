import { flightOf, isClosed, trainOf, type Group, type Mode, type Seat } from './guide';
import { DISTRICT, DISTRICTS, PLACES, type District, type Kind, type Place } from './data';

/* ------------------------------ months ------------------------------ */

export const MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
export const MONTHS_SHORT = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];

/** General rule by kind of place (winter for sea and heritage, rains for waterfalls and haors …). Months are 1–12. */
const KIND_MONTHS: Record<Kind, { best: number[]; avoid: number[]; why: string }> = {
  sea: { best: [11, 12, 1, 2, 3], avoid: [6, 7, 8], why: 'শীতে সাগর শান্ত, বর্ষায় উত্তাল' },
  island: { best: [11, 12, 1, 2], avoid: [5, 6, 7, 8, 9], why: 'ঝড়ের মৌসুমে নৌপথ ঝুঁকির' },
  hill: { best: [10, 11, 12, 1, 2, 3], avoid: [6, 7, 8], why: 'ভারী বৃষ্টিতে পাহাড়ধসের ঝুঁকি' },
  waterfall: { best: [6, 7, 8, 9, 10], avoid: [3, 4], why: 'বর্ষায় পানি বেশি, পথ তখন পিচ্ছিল' },
  haor: { best: [6, 7, 8, 9, 10], avoid: [3, 4], why: 'বর্ষায় হাওর পানিতে ভরে' },
  river: { best: [10, 11, 12, 1, 2, 3], avoid: [], why: 'শুকনো মৌসুমে আরাম' },
  forest: { best: [11, 12, 1, 2, 3], avoid: [], why: 'শীতে হাঁটা সহজ' },
  tea: { best: [5, 6, 7, 8, 9, 10, 11], avoid: [], why: 'চা তোলার মৌসুমে বাগান সবুজ' },
  heritage: { best: [11, 12, 1, 2], avoid: [], why: 'ঠান্ডা আবহাওয়ায় ঘোরা আরাম' },
  faith: { best: [11, 12, 1, 2], avoid: [], why: 'ঠান্ডা আবহাওয়ায় ঘোরা আরাম' },
  museum: { best: [], avoid: [], why: 'সারা বছর যাওয়া যায়' },
  park: { best: [11, 12, 1, 2], avoid: [], why: 'ঠান্ডা আবহাওয়ায় ঘোরা আরাম' },
};

/** Places that don't follow the rule of their kind. */
const PLACE_MONTHS: Record<string, { best: number[]; why: string }> = {
  'baikka-beel': { best: [11, 12, 1, 2], why: 'শীতে অতিথি পাখি আসে' },
  'tanguar-haor': { best: [7, 8, 9, 12, 1], why: 'বর্ষায় পানি, শীতে পাখি' },
  bichnakandi: { best: [6, 7, 8, 9, 10], why: 'বর্ষায় স্রোত থাকে' },
  ratargul: { best: [6, 7, 8, 9, 10], why: 'বর্ষায় বন পানিতে ডোবে' },
  'floating-guava-market': { best: [7, 8, 9], why: 'পেয়ারার মৌসুম' },
  'shimul-bagan': { best: [2], why: 'শিমুল ফোটার সময়' },
  gadkhali: { best: [12, 1, 2], why: 'ফুলের মৌসুম' },
  tetulia: { best: [10, 11], why: 'আকাশ পরিষ্কার থাকলে কাঞ্চনজঙ্ঘা দেখা যায়' },
  nafakhum: { best: [9, 10, 11], why: 'পানি থাকে, স্রোত কমে' },
  himchari: { best: [11, 12, 1, 2], why: 'সৈকতের সঙ্গে ঘোরার সময়' },
};

export type Season = 'best' | 'ok' | 'avoid';
export function seasonOf(p: Place, month: number): Season {
  const o = PLACE_MONTHS[p.id];
  if ((o?.best ?? KIND_MONTHS[p.kind].best).includes(month)) return 'best';
  return !o && KIND_MONTHS[p.kind].avoid.includes(month) ? 'avoid' : 'ok';
}
export const seasonWhy = (p: Place) => PLACE_MONTHS[p.id]?.why ?? KIND_MONTHS[p.kind].why;

/** A district is "best" when most of its places are, "avoid" when most are. */
export function districtSeason(id: string, month: number): Season {
  const s = PLACES.filter((p) => p.d === id && p.kind !== 'museum').map((p) => seasonOf(p, month));
  if (!s.length) return 'ok';
  if (s.filter((x) => x === 'best').length * 2 >= s.length) return 'best';
  return s.filter((x) => x === 'avoid').length * 2 > s.length ? 'avoid' : 'ok';
}

/* ------------------------------ distance and fare ------------------------------ */

type LL = { lat: number; lng: number };
export function airKm(a: LL, b: LL): number {
  const p = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * p) / 2) ** 2 + Math.cos(a.lat * p) * Math.cos(b.lat * p) * Math.sin(((b.lng - a.lng) * p) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/**
 * Road ÷ straight line: the median of 13 routes whose road distance BRTA has published
 * (1.03 to 1.58), so an estimate can be off by a fifth or so.
 */
export const ROAD = 1.29;
export const roadKm = (a: LL, b: LL) => airKm(a, b) * ROAD;

/** Road distances from BRTA's fare lists (Prothom Alo, 25 Apr and 24 Sep 2026). */
const KNOWN_KM: Record<string, number> = {
  'dhaka-chattogram': 242,
  'dhaka-cumilla': 102,
  'dhaka-sylhet': 257,
  'dhaka-barishal': 171,
  'dhaka-mymensingh': 116,
  'dhaka-rajshahi': 267,
  'dhaka-tangail': 90,
  'dhaka-coxsbazar': 396,
  'chattogram-noakhali': 147,
  'chattogram-cumilla': 154,
};

/**
 * Government diesel-bus fare, ৳ per km per seat, in force since 22 Sep 2026.
 * 2.40 is for a 51-seat bus; a 40-seat bus charges 51/40 of it. When the government
 * changes the fare, change FARE and FARE_DATE here: every estimate follows.
 */
export const FARE = { seat51: 2.4, seat40: 3.06 };
export const FARE_DATE = '২২ সেপ্টেম্বর ২০২৬';
export const FARE_SOURCE = 'https://bangla.bdnews24.com/bangladesh/t496z6c30i';

export interface Trip {
  km: number;
  /** true = published road distance, false = estimated from the map */
  known: boolean;
  low: number;
  high: number;
}
export function busTrip(from: District, to: LL & { id?: string }): Trip {
  const k = to.id && (KNOWN_KM[`${from.id}-${to.id}`] ?? KNOWN_KM[`${to.id}-${from.id}`]);
  const km = Math.round(k || roadKm(from, to));
  return { km, known: !!k, low: Math.round(km * FARE.seat51), high: Math.round(km * FARE.seat40) };
}

/* ------------------------------ budget ------------------------------ */

export interface TripPrefs {
  from: string;
  people: number;
  days: number;
  budget: number;
  /** the visitor's own guesses: ৳ per room per night, ৳ per person per day */
  room: number;
  food: number;
  local: number;
  mode: Mode;
  seat: Seat;
  /** the visitor's own one-way air ticket price; 0 = use the published one */
  ticket: number;
  group: Group;
  /** of `people`, how many are children (family only) */
  kids: number;
  /** friends sharing one room */
  share: number;
}
/** Starting guesses only, not collected prices; the page says so and lets the visitor change them. */
export const DEFAULT_PREFS: TripPrefs = { from: 'dhaka', people: 2, days: 3, budget: 10000, room: 1000, food: 450, local: 250, mode: 'bus', seat: 'chair', ticket: 0, group: 'friends', kids: 0, share: 2 };

/** Rooms: two adults to a room, and up to two children with them; friends share as they choose. */
export function roomsOf(pr: TripPrefs): number {
  if (pr.group === 'friends') return Math.ceil(pr.people / Math.max(1, pr.share));
  if (pr.group === 'solo') return pr.people;
  const kids = Math.min(pr.kids, pr.people - 1);
  return Math.max(Math.ceil((pr.people - kids) / 2), Math.ceil(kids / 2));
}

/** One-way ticket per person, or null when that way of travel doesn't reach there (or we know no fare). */
export function ticketOf(pr: TripPrefs, to: string): { one: number; end: string } | null {
  if (pr.mode === 'train') {
    const t = trainOf(pr.from, to);
    return t ? { one: t[pr.seat], end: t.end } : null;
  }
  const f = flightOf(pr.from, to);
  const one = f && (pr.ticket || f.fare);
  return f && one ? { one, end: f.end } : null;
}

export function costOf(pr: TripPrefs, to: District) {
  const same = pr.from === to.id;
  const trip = busTrip(DISTRICT[pr.from], to);
  const tk = pr.mode === 'bus' || same ? null : ticketOf(pr, to.id);
  const reach = same || pr.mode === 'bus' || !!tk;
  const ride = same ? 0 : (tk ? tk.one : trip.high) * 2 * pr.people;
  const kids = pr.group === 'family' ? Math.min(pr.kids, pr.people - 1) : 0;
  const rooms = roomsOf(pr);
  const stay = rooms * Math.max(0, pr.days - 1) * pr.room;
  // a child's meals are counted as half
  const food = Math.round((pr.people - kids / 2) * pr.days * pr.food);
  const local = pr.people * pr.days * pr.local;
  return { trip, reach, end: tk?.end ?? '', ride, rooms, stay, food, local, total: ride + stay + food + local };
}

/** Districts the budget covers: this month's best first, then the ones with more to see. */
export function withinBudget(pr: TripPrefs, month: number) {
  return DISTRICTS.map((d) => ({ d, cost: costOf(pr, d), season: districtSeason(d.id, month), n: PLACES.filter((p) => p.d === d.id).length }))
    .filter((x) => x.cost.reach && x.cost.total <= pr.budget && x.d.id !== pr.from)
    .sort((a, b) => rank[b.season] - rank[a.season] || b.n - a.n || a.cost.total - b.cost.total);
}
const rank: Record<Season, number> = { best: 2, ok: 1, avoid: 0 };

/** Places near enough to go in the morning and be back by night. */
export function dayTrips(from: string, month: number, maxKm = 80) {
  const o = DISTRICT[from];
  return PLACES.filter((p) => p.kind !== 'island' && p.id !== 'katka' && !isClosed(p.id))
    .map((p) => ({ p, trip: busTrip(o, { lat: p.lat, lng: p.lng }), season: seasonOf(p, month) }))
    .filter((x) => x.trip.km <= maxKm && x.season !== 'avoid')
    .sort((a, b) => a.trip.km - b.trip.km);
}

export const nearby = (p: Place, n = 5) =>
  PLACES.filter((x) => x.id !== p.id)
    .map((x) => ({ p: x, km: Math.round(roadKm(p, x)) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, n);

/* ------------------------------ day-by-day plan ------------------------------ */

/** Rough hours at a place of each kind, used only to split places into days. */
const HOURS: Record<Kind, number> = { sea: 3, island: 6, hill: 4, waterfall: 4, haor: 5, river: 2.5, forest: 3.5, tea: 2.5, heritage: 1.5, faith: 1, museum: 1.5, park: 2.5 };
const DAY_HOURS = 8;

export interface PlanDay {
  stops: { p: Place; km: number }[];
}
/** Nearest-next route from the district town, cut into days of about 8 hours. */
export function makePlan(districtId: string, days: number, month: number, picked: string[] = [], skip: string[] = []): { days: PlanDay[]; left: Place[] } {
  const home = DISTRICT[districtId];
  const own = PLACES.filter((p) => picked.includes(p.id));
  const pool = (own.length ? own : PLACES.filter((p) => p.d === districtId || (airKm(home, p) < 40 && p.kind !== 'island')))
    .filter((p) => !skip.includes(p.id) && !isClosed(p.id) && (own.length > 0 || seasonOf(p, month) !== 'avoid'));
  const out: PlanDay[] = [];
  const left = [...pool];
  for (let i = 0; i < days && left.length; i++) {
    const day: PlanDay = { stops: [] };
    let at: LL = home;
    let used = 0;
    while (left.length) {
      left.sort((a, b) => airKm(at, a) - airKm(at, b));
      const next = left[0];
      const km = roadKm(at, next);
      const h = HOURS[next.kind] + km / 30;
      if (day.stops.length && used + h > DAY_HOURS) break;
      day.stops.push({ p: next, km: Math.round(km) });
      used += h;
      at = next;
      left.shift();
    }
    out.push(day);
  }
  return { days: out, left };
}

export function routeLink(home: District, day: PlanDay): string {
  const q = day.stops.map((s) => `${s.p.name}, ${DISTRICT[s.p.d].name}`);
  const u = new URLSearchParams({ api: '1', origin: `${home.name}, বাংলাদেশ`, destination: q[q.length - 1], travelmode: 'driving' });
  if (q.length > 1) u.set('waypoints', q.slice(0, -1).join('|'));
  return `https://www.google.com/maps/dir/?${u}`;
}

/* ------------------------------ holidays ------------------------------ */

/** Government holidays of 2027 (list published 5 Nov 2026). moon = may move a day with the moon. Add 2028 here when it is out. */
export const HOLIDAY_SOURCE = 'https://www.jugantor.com/national/1179682';
const HOLIDAYS: { from: string; to?: string; name: string; moon?: boolean }[] = [
  { from: '2027-01-24', name: 'শবে বরাত', moon: true },
  { from: '2027-02-21', name: 'শহীদ দিবস ও আন্তর্জাতিক মাতৃভাষা দিবস' },
  { from: '2027-03-05', name: 'জুমাতুল বিদা', moon: true },
  { from: '2027-03-07', name: 'শবে কদর', moon: true },
  { from: '2027-03-08', to: '2027-03-12', name: 'ঈদুল ফিতর', moon: true },
  { from: '2027-03-26', name: 'স্বাধীনতা ও জাতীয় দিবস' },
  { from: '2027-04-14', name: 'পহেলা বৈশাখ' },
  { from: '2027-05-01', name: 'মে দিবস' },
  { from: '2027-05-15', to: '2027-05-20', name: 'ঈদুল আজহা ও বুদ্ধপূর্ণিমা', moon: true },
  { from: '2027-06-16', name: 'আশুরা', moon: true },
  { from: '2027-08-05', name: 'জুলাই গণ-অভ্যুত্থান দিবস' },
  { from: '2027-08-15', name: 'ঈদে মিলাদুন্নবী', moon: true },
  { from: '2027-08-25', name: 'জন্মাষ্টমী' },
  { from: '2027-10-09', to: '2027-10-10', name: 'দুর্গাপূজা' },
  { from: '2027-11-07', name: 'জাতীয় বিপ্লব ও সংহতি দিবস' },
  { from: '2027-12-16', name: 'বিজয় দিবস' },
  { from: '2027-12-25', name: 'বড়দিন' },
];

const DAY = 86400000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
export const todayDhaka = () => iso(Date.now() + 6 * 3600000);

export interface LongBreak {
  from: string;
  to: string;
  days: number;
  names: string[];
  moon: boolean;
}
/** Runs of 3+ free days (holidays joined with Friday–Saturday), not yet over. */
export function longBreaks(today = todayDhaka()): LongBreak[] {
  const off = new Map<string, (typeof HOLIDAYS)[number]>();
  for (const h of HOLIDAYS) for (let t = Date.parse(h.from); t <= Date.parse(h.to ?? h.from); t += DAY) off.set(iso(t), h);
  const free = (t: number) => off.has(iso(t)) || [5, 6].includes(new Date(t).getUTCDay());
  const out: LongBreak[] = [];
  const end = Date.parse(HOLIDAYS[HOLIDAYS.length - 1].to ?? HOLIDAYS[HOLIDAYS.length - 1].from) + 3 * DAY;
  for (let t = Date.parse(HOLIDAYS[0].from) - 4 * DAY; t < end; t += DAY) {
    if (!free(t)) continue;
    const s = t;
    const hs = new Set<(typeof HOLIDAYS)[number]>();
    while (free(t)) {
      const h = off.get(iso(t));
      if (h) hs.add(h);
      t += DAY;
    }
    const days = (t - s) / DAY;
    if (days >= 3 && hs.size && iso(t - DAY) >= today) out.push({ from: iso(s), to: iso(t - DAY), days, names: [...hs].map((h) => h.name), moon: [...hs].some((h) => h.moon) });
  }
  return out;
}

/** Well-known places first, for suggestions of a few. */
const FEATURED = ['coxs-bazar-beach', 'sajek', 'srimangal-tea', 'kuakata', 'nilachol', 'jaflong', 'ratargul', 'tanguar-haor', 'paharpur', 'kaptai-lake', 'sixty-dome-mosque', 'bichnakandi', 'mahasthangarh', 'nikli-haor', 'khoiyachora', 'madhabkunda', 'lawachara', 'kantajew-temple', 'panam-city', 'birishiri', 'tetulia', 'floating-guava-market'];
export function suggest(month: number, n = 4, skip = 0) {
  const all = FEATURED.map((id) => PLACES.find((p) => p.id === id)!).filter((p) => p && !isClosed(p.id) && seasonOf(p, month) === 'best');
  // skip: start further down the list, so neighbouring holidays don't repeat the same three
  return all.length <= n ? all : Array.from({ length: n }, (_, i) => all[(skip + i) % all.length]);
}

/** Places that suit a kind of company this month, well-known ones first, at most two of a kind. */
export function forGroup(kinds: Kind[], month: number, leave: string[] = [], n = 6) {
  const rank = (p: Place) => (FEATURED.includes(p.id) ? FEATURED.indexOf(p.id) : 99);
  const count: Partial<Record<Kind, number>> = {};
  return PLACES.filter((p) => kinds.includes(p.kind) && !isClosed(p.id) && !leave.includes(p.id) && seasonOf(p, month) !== 'avoid')
    .sort((a, b) => Number(seasonOf(b, month) === 'best') - Number(seasonOf(a, month) === 'best') || rank(a) - rank(b) || kinds.indexOf(a.kind) - kinds.indexOf(b.kind))
    .filter((p) => (count[p.kind] = (count[p.kind] ?? 0) + 1) <= 2)
    .slice(0, n);
}

/* ------------------------------ splitting costs ------------------------------ */

export interface Spend {
  id: number;
  what: string;
  amount: number;
  /** index of who paid, and of everyone it was for */
  by: number;
  who: number[];
}
/** Whole-taka shares: any taka left over goes to the first people, so the sum always matches. */
export function balances(n: number, list: Spend[]): number[] {
  const out = Array<number>(n).fill(0);
  for (const s of list) {
    if (!s.who.length) continue;
    out[s.by] += s.amount;
    const each = Math.floor(s.amount / s.who.length);
    let rest = s.amount - each * s.who.length;
    for (const w of s.who) out[w] -= each + (rest-- > 0 ? 1 : 0);
  }
  return out;
}
/** Who pays whom: the largest debt to the largest credit until nothing is left (at most n-1 payments). */
export function settle(bal: number[]): { from: number; to: number; amount: number }[] {
  const b = [...bal];
  const out: { from: number; to: number; amount: number }[] = [];
  for (;;) {
    const from = b.indexOf(Math.min(...b));
    const to = b.indexOf(Math.max(...b));
    const amount = Math.min(-b[from], b[to]);
    if (!(amount > 0)) return out;
    b[from] += amount;
    b[to] -= amount;
    out.push({ from, to, amount });
  }
}
