import { DISTRICT, DISTRICTS, KINDS, PLACES, whereOf, type Place } from './data';
import { MONTHS, dayTrips, seasonOf, suggest, todayDhaka } from './plan';

/** What the home page needs of the travel library: six places, not the whole of it. */
export interface HomePlace {
  id: string;
  name: string;
  where: string;
  kind: string;
  emoji: string;
  color: string;
  about: string;
  /** road distance from the chosen district's town, null when no district is chosen */
  km: number | null;
  /** "অক্টোবর থেকে মার্চ", or all the year round */
  when: string;
  good: boolean;
}
export interface HomeTravel {
  from: { id: string; name: string } | null;
  month: string;
  total: number;
  places: HomePlace[];
  districts: [string, string][];
}

/** The good months as a stretch: "অক্টোবর থেকে মার্চ". */
function bestMonths(p: Place): string {
  const ok = MONTHS.map((_, i) => seasonOf(p, i + 1) === 'best');
  if (!ok.includes(true)) return 'সারা বছর যাওয়া যায়';
  const out: string[] = [];
  for (let i = 0; i < 12; i++) {
    if (!ok[i] || ok[(i + 11) % 12]) continue;
    let e = i;
    while (ok[(e + 1) % 12] && (e + 1) % 12 !== i) e++;
    out.push(e === i ? MONTHS[i] : `${MONTHS[i]} থেকে ${MONTHS[e % 12]}`);
  }
  return `ভালো সময়: ${out.join(', ')}`;
}
const card = (p: Place, month: number, km: number | null): HomePlace => ({ id: p.id, name: p.name, where: whereOf(p), kind: KINDS[p.kind].name, emoji: KINDS[p.kind].emoji, color: KINDS[p.kind].color, about: p.about, km, good: seasonOf(p, month) === 'best', when: bestMonths(p) });

const N = 6;
/** Near the chosen district (a day out) first, then well-known places that suit the month; no more than two of a kind at first. */
export function homeTravel(from: string | null, month = Number(todayDhaka().slice(5, 7))): HomeTravel {
  const o = from && DISTRICT[from] ? DISTRICT[from] : null;
  const near = o ? dayTrips(o.id, month).sort((a, b) => Number(b.season === 'best') - Number(a.season === 'best') || a.trip.km - b.trip.km) : [];
  const out: HomePlace[] = [];
  const kinds: Record<string, number> = {};
  for (const max of [2, N]) {
    for (const x of near) {
      if (out.length >= N || out.some((q) => q.id === x.p.id) || (kinds[x.p.kind] ?? 0) >= max) continue;
      kinds[x.p.kind] = (kinds[x.p.kind] ?? 0) + 1;
      out.push(card(x.p, month, x.trip.km));
    }
  }
  if (out.length < N) {
    const used: Record<string, number> = {};
    for (const max of [1, N])
      for (const p of suggest(month, 99)) {
        if (out.length >= N || out.some((q) => q.id === p.id) || (used[p.kind] ?? 0) >= max) continue;
        used[p.kind] = (used[p.kind] ?? 0) + 1;
        out.push(card(p, month, null));
      }
  }
  return { from: o && { id: o.id, name: o.name }, month: MONTHS[month - 1], total: PLACES.length, places: out, districts: DISTRICTS.map((d): [string, string] => [d.id, d.name]).sort((a, b) => a[1].localeCompare(b[1], 'bn')) };
}
/** the library's own id of a district, by its Bangla name */
export const districtByName = (name: string | undefined) => DISTRICTS.find((d) => d.name === name)?.id ?? null;
