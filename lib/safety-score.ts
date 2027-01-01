import type { Report, Road, RoadStatus } from './types';

/**
 * এলাকার সেফটি স্কোর: worked out on demand from published reports (last 90 days), "আমিও দেখেছি"
 * counts and the present state of the roads. No table of its own.
 *
 * It answers "how serious are the things people report here, and how many are dealt with",
 * never "how many reports are there". So a big or active area is not marked down for speaking up:
 *
 *   worry of a report  = 1 serious · 0.5 medium · 0.2 minor
 *                        × 0.25 once it is solved, × 0.7 while fewer than 3 people have confirmed it
 *   weight of a report = 1 in the first 30 days, 0.7 to 60, 0.4 to 90
 *   reports part       = 100 − the weighted AVERAGE worry (pulled to the middle while reports are few)
 *   roads part         = share of the places with a known state that are passable
 *   score              = 75% reports + 25% roads (reports alone when under 3 places are known)
 *
 * Under MIN_REPORTS there is no score at all: silence is not safety.
 */
export const LOOKBACK_DAYS = 90;
export const MIN_REPORTS = 5;
export const MIN_ROADS = 3;
export const VERIFIED_THRESHOLD = 3;
const WORRY = { serious: 1, medium: 0.5, minor: 0.2 } as const;
const PRIOR_N = 4;
const PRIOR_WORRY = 0.35;
const DAY = 24 * 60 * 60 * 1000;

export type Severity = keyof typeof WORRY;
export type Grade = 'safe' | 'caution' | 'risk';

/** Required honest disclaimer shown everywhere the score is displayed. */
export const SCORE_DISCLAIMER = 'এটি ব্যবহারকারীদের রিপোর্টের ভিত্তিতে আনুমানিক স্কোর';

const SERIOUS_CATEGORIES = new Set(['নিরাপত্তা', 'নারী নিরাপত্তা', 'দুর্যোগ', 'বন্যা']);
const MEDIUM_CATEGORIES = new Set(['দুর্নীতি', 'সড়ক ও যানজট', 'ভ্রমণ সহায়তা', 'স্বাস্থ্য']);

export function severityOf(category: string): Severity {
  if (SERIOUS_CATEGORIES.has(category)) return 'serious';
  if (MEDIUM_CATEGORIES.has(category)) return 'medium';
  return 'minor';
}

export const BAD_ROAD_STATUSES: ReadonlySet<RoadStatus> = new Set<RoadStatus>(['bad', 'closed', 'waterlogged', 'incident', 'accident']);

/** Words about what to do, not a verdict on the place. */
export const GRADE_META: Record<Grade, { label: string; advice: string; color: string; ring: string }> = {
  safe: { label: 'এখন শান্ত', advice: 'বড় কোনো সমস্যার খবর কম।', color: 'text-[color:var(--chip-green-tx)]', ring: '#10b981' },
  caution: { label: 'একটু সতর্ক থাকুন', advice: 'কিছু সমস্যার খবর আছে, নিচে দেখে নিন।', color: 'text-[color:var(--chip-amber-tx)]', ring: '#f59e0b' },
  risk: { label: 'বেশি সতর্ক থাকুন', advice: 'গুরুতর কয়েকটা সমস্যা এখনো মেটেনি।', color: 'text-[color:var(--chip-red-tx)]', ring: '#ef4444' },
};
export const gradeOf = (score: number): Grade => (score >= 70 ? 'safe' : score >= 45 ? 'caution' : 'risk');

export interface SafetyBreakdown {
  total_reports: number;
  serious_reports: number;
  resolved_reports: number;
  roads_known: number;
  roads_ok: number;
  /** vs the 90 days before: only when both windows have enough reports */
  trend: 'up' | 'down' | 'same' | 'none';
}

export interface SafetyScore {
  /** null = too few reports to say anything */
  score: number | null;
  grade: Grade | null;
  /** how much to lean on it */
  basis: 'low' | 'medium' | 'good' | null;
  breakdown: SafetyBreakdown;
  computed_at: string;
}

export function worryOf(r: Report, verified: number): number {
  return WORRY[severityOf(r.category)] * (r.status === 'resolved' ? 0.25 : 1) * (verified >= VERIFIED_THRESHOLD ? 1 : 0.7);
}

function reportsPart(reports: Report[], verify: Record<number, number>, now: number): number {
  let sum = PRIOR_N * PRIOR_WORRY;
  let n = PRIOR_N;
  for (const r of reports) {
    const age = (now - new Date(r.created_at).getTime()) / DAY;
    const w = age <= 30 ? 1 : age <= 60 ? 0.7 : 0.4;
    sum += w * worryOf(r, verify[r.id] ?? 0);
    n += w;
  }
  return 100 * (1 - sum / n);
}

export function computeSafetyScore(reports: Report[], roads: Road[], verify: Record<number, number>, older: Report[] = [], now = Date.now()): SafetyScore {
  const known = roads.filter((r) => r.current_status);
  const ok = known.filter((r) => !BAD_ROAD_STATUSES.has(r.current_status as RoadStatus)).length;
  const part = reportsPart(reports, verify, now);
  const enough = reports.length >= MIN_REPORTS;
  const score = enough ? Math.round(known.length >= MIN_ROADS ? part * 0.75 + (ok / known.length) * 25 : part) : null;

  let trend: SafetyBreakdown['trend'] = 'none';
  if (enough && older.length >= MIN_REPORTS) {
    // the older reports are judged by the same rule, as if seen 90 days ago; a few points either way is noise
    const d = part - reportsPart(older, verify, now - LOOKBACK_DAYS * DAY);
    trend = d > 4 ? 'up' : d < -4 ? 'down' : 'same';
  }
  return {
    score,
    grade: score == null ? null : gradeOf(score),
    basis: !enough ? null : reports.length < 15 ? 'low' : reports.length < 40 ? 'medium' : 'good',
    breakdown: {
      total_reports: reports.length,
      serious_reports: reports.filter((r) => severityOf(r.category) === 'serious').length,
      resolved_reports: reports.filter((r) => r.status === 'resolved').length,
      roads_known: known.length,
      roads_ok: ok,
      trend,
    },
    computed_at: new Date(now).toISOString(),
  };
}

export const lookbackStart = (now = Date.now()): number => now - LOOKBACK_DAYS * DAY;
