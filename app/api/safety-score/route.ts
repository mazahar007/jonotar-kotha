import { NextRequest } from 'next/server';
import { ok, okCached } from '@/lib/api';
import { getDistricts, getDivisions, getReports, getThanas, getUnions, getUpazilas } from '@/lib/store';
import { getRoads } from '@/lib/roads-store';
import { getReportStats } from '@/lib/report-comments';
import {
  GRADE_META,
  SCORE_DISCLAIMER,
  computeSafetyScore,
  lookbackStart,
  type SafetyScore,
} from '@/lib/safety-score';
import type { LocationIds, Report, RoadKind } from '@/lib/types';

function numParam(req: NextRequest, key: string): number | null {
  const raw = req.nextUrl.searchParams.get(key);
  if (!raw) return null;
  const n = Number(raw);
  return Number.isNaN(n) ? null : n;
}

const LEVELS = ['union_id', 'thana_id', 'upazila_id', 'district_id', 'division_id'] as const;
type Level = (typeof LEVELS)[number];

/** The most specific level the visitor picked (union → … → division), or null for "সব এলাকা". */
function deepestLevel(f: Partial<LocationIds>): Level | null {
  return LEVELS.find((k) => f[k] != null) ?? null;
}

/**
 * A report belongs to the requested area only when its own stored location
 * matches the most specific level asked for (e.g. thana_id for a থানা).
 * Reports with no location count only in the "সব এলাকা" total — before,
 * they were counted for every area, so every division/district showed the
 * same score.
 */
function inArea(r: Report, f: Partial<LocationIds>): boolean {
  const level = deepestLevel(f);
  if (!level) return true;
  return r[level] != null && r[level] === f[level];
}

const LEVEL_WORD: Record<Level, string> = {
  division_id: 'বিভাগ',
  district_id: 'জেলা',
  upazila_id: 'উপজেলা',
  thana_id: 'থানা',
  union_id: 'ইউনিয়ন',
};

/** Bangla possessive: জেলা → জেলার, বিভাগ → বিভাগের, ইউনিয়ন → ইউনিয়নের. */
function genitive(label: string): string {
  return /[\u09BE-\u09CC]$|[অআইঈউঊএঐওঔ]$/.test(label) ? `${label}র` : `${label}ের`;
}

/** Human name of the chosen area, e.g. "ময়মনসিংহ জেলা". */
async function areaLabel(f: Partial<LocationIds>): Promise<string> {
  const level = deepestLevel(f);
  if (!level) return 'সব এলাকা';
  const id = f[level]!;
  const rows =
    level === 'division_id'
      ? await getDivisions()
      : level === 'district_id'
        ? await getDistricts()
        : level === 'upazila_id'
          ? await getUpazilas()
          : level === 'thana_id'
            ? await getThanas()
            : await getUnions();
  const name = (rows as { id: number; name_bn: string }[]).find((x) => x.id === id)?.name_bn;
  return name ? `${name} ${LEVEL_WORD[level]}` : LEVEL_WORD[level];
}

export interface SafetyScoreResponse extends SafetyScore {
  grade_label: string;
  area: Partial<LocationIds>;
  /** e.g. "ময়মনসিংহ জেলা" / "সব এলাকা". */
  area_label: string;
  /** Possessive heading, e.g. "ময়মনসিংহ জেলার সেফটি স্কোর". */
  area_heading: string;
  /** No reports and no roads in this area → the score is only a starting value. */
  no_data: boolean;
  disclaimer: string;
}

/** GET /api/safety-score?thana_id=…&union_id=… — public.
    0–100 area safety score from the last 90 days of reports + current
    road/spot statuses + verifications. Works fully in demo mode (Supabase
    optional, seed data is used when it's absent). */
export async function GET(req: NextRequest): Promise<Response> {
  const area: Partial<LocationIds> = {
    division_id: numParam(req, 'division_id'),
    district_id: numParam(req, 'district_id'),
    upazila_id: numParam(req, 'upazila_id'),
    thana_id: numParam(req, 'thana_id'),
    union_id: numParam(req, 'union_id'),
  };

  const [reports, roads, label] = await Promise.all([
    getReports(),
    getRoads({ ...area } as Partial<LocationIds> & { kind?: RoadKind }),
    areaLabel(area),
  ]);

  const now = Date.now();
  const windowStart = lookbackStart(now);
  const prevStart = windowStart - 90 * 24 * 60 * 60 * 1000;

  const inWindow: Report[] = [];
  const older: Report[] = [];
  for (const r of reports) {
    if (!inArea(r, area)) continue;
    const t = new Date(r.created_at).getTime();
    if (Number.isNaN(t)) continue;
    if (t >= windowStart) inWindow.push(r);
    else if (t >= prevStart) older.push(r);
  }

  const verifyCounts: Record<number, number> = {};
  const stats = await getReportStats(inWindow.map((r) => r.id));
  for (const r of inWindow) verifyCounts[r.id] = stats[r.id]?.verify_count ?? 0;

  const result = computeSafetyScore(inWindow, roads, verifyCounts, older);

  const body: SafetyScoreResponse = {
    ...result,
    grade_label: GRADE_META[result.grade].label,
    area,
    area_label: label,
    area_heading: label === 'সব এলাকা' ? 'সব এলাকার সেফটি স্কোর' : `${genitive(label)} সেফটি স্কোর`,
    no_data: inWindow.length === 0 && older.length === 0 && roads.length === 0,
    disclaimer: SCORE_DISCLAIMER,
  };
  return okCached(body, 60);
}
