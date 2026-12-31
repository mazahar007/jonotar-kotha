import { NextRequest } from 'next/server';
import { okCached } from '@/lib/api';
import { getDistricts, getDivisions, getReports, getThanas, getUnions, getUpazilas } from '@/lib/store';
import { getRoads } from '@/lib/roads-store';
import { getReportStats } from '@/lib/report-comments';
import {
  SCORE_DISCLAIMER,
  computeSafetyScore,
  lookbackStart,
  worryOf,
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

/** An unsolved problem worth knowing about before going out. */
export interface SafetyWatch {
  id: number;
  title: string;
  category: string;
  created_at: string;
  confirmed: number;
}

export interface SafetyScoreResponse extends SafetyScore {
  /** e.g. "ময়মনসিংহ জেলা" / "সব এলাকা". */
  area_label: string;
  /** Possessive, e.g. "ময়মনসিংহ জেলার". */
  area_of: string;
  watch: SafetyWatch[];
  disclaimer: string;
}

/** GET /api/safety-score?upazila_id=… : see lib/safety-score.ts for how it is worked out. */
export async function GET(req: NextRequest): Promise<Response> {
  const area: Partial<LocationIds> = {
    division_id: numParam(req, 'division_id'),
    district_id: numParam(req, 'district_id'),
    upazila_id: numParam(req, 'upazila_id'),
    thana_id: numParam(req, 'thana_id'),
    union_id: numParam(req, 'union_id'),
  };
  const [reports, roads, label] = await Promise.all([getReports(), getRoads({ ...area } as Partial<LocationIds> & { kind?: RoadKind }), areaLabel(area)]);

  const now = Date.now();
  const windowStart = lookbackStart(now);
  const prevStart = lookbackStart(windowStart);
  const inWindow: Report[] = [];
  const older: Report[] = [];
  for (const r of reports) {
    if (!inArea(r, area)) continue;
    const t = new Date(r.created_at).getTime();
    if (t >= windowStart) inWindow.push(r);
    else if (t >= prevStart) older.push(r);
  }
  const stats = await getReportStats([...inWindow, ...older].map((r) => r.id));
  const seen: Record<number, number> = {};
  for (const r of [...inWindow, ...older]) seen[r.id] = stats[r.id]?.verify_count ?? 0;

  const watch = inWindow
    .filter((r) => r.status !== 'resolved' && worryOf(r, 99) >= 0.5)
    .sort((a, b) => worryOf(b, seen[b.id]) - worryOf(a, seen[a.id]) || (a.created_at < b.created_at ? 1 : -1))
    .slice(0, 3)
    .map((r) => ({ id: r.id, title: r.title, category: r.category, created_at: r.created_at, confirmed: seen[r.id] }));

  const payload: SafetyScoreResponse = { ...computeSafetyScore(inWindow, roads, seen, older, now), area_label: label, area_of: genitive(label), watch, disclaimer: SCORE_DISCLAIMER };
  return okCached(payload, 60);
}
