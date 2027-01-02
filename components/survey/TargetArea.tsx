'use client';

import { useEffect, useState } from 'react';
import Select from '@/components/Select';
import type { SurveyTargetLevel } from '@/lib/types';

type Row = { id: number; name_bn: string };
type Step = Exclude<SurveyTargetLevel, 'all'>;
const PATH: Record<Step, Step[]> = {
  division: ['division'],
  district: ['division', 'district'],
  upazila: ['division', 'district', 'upazila'],
  thana: ['division', 'district', 'upazila', 'thana'],
  union: ['division', 'district', 'upazila', 'union'],
};
const NAME: Record<Step, string> = { division: 'বিভাগ', district: 'জেলা', upazila: 'উপজেলা', thana: 'থানা', union: 'ইউনিয়ন' };
const URL_OF: Record<Step, (up: number) => string> = {
  division: () => '/api/locations/divisions',
  district: (x) => `/api/locations/districts?division_id=${x}`,
  upazila: (x) => `/api/locations/upazilas?district_id=${x}`,
  thana: (x) => `/api/locations/thanas?upazila_id=${x}`,
  union: (x) => `/api/locations/unions?upazila_id=${x}`,
};

/** Only the boxes the chosen level needs: a district survey asks for the division and the district, nothing more. */
export default function TargetArea({ level, onChange }: { level: Step; onChange: (id: number | null, label: string) => void }) {
  const [ids, setIds] = useState<Partial<Record<Step, number>>>({});
  const [rows, setRows] = useState<Partial<Record<Step, Row[]>>>({});
  const path = PATH[level];

  // lists that are needed now and not here yet
  useEffect(() => {
    let on = true;
    path.forEach((k, i) => {
      const up = i === 0 ? 0 : ids[path[i - 1]];
      if (up === undefined || rows[k]) return;
      fetch(URL_OF[k](up))
        .then((r) => r.json())
        .then((d) => on && Array.isArray(d) && setRows((x) => ({ ...x, [k]: d })))
        .catch(() => {});
    });
    return () => {
      on = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, ids]);

  useEffect(() => {
    const id = ids[level];
    const r = rows[level]?.find((x) => x.id === id);
    onChange(r ? r.id : null, r ? `${r.name_bn} ${NAME[level]}` : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, ids, rows]);

  function pick(k: Step, v: string) {
    const below = (['division', 'district', 'upazila', 'thana', 'union'] as Step[]).filter((x) => x !== k && PATH[x].includes(k));
    setIds((x) => {
      const n = { ...x, [k]: v ? Number(v) : undefined };
      for (const b of below) delete n[b];
      if (!v) delete n[k];
      return n;
    });
    setRows((x) => {
      const n = { ...x };
      for (const b of below) delete n[b];
      return n;
    });
  }

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {path.map((k, i) => (
        <Select
          key={k}
          value={ids[k] ?? ''}
          disabled={i > 0 && !ids[path[i - 1]]}
          onChange={(e) => pick(k, e.target.value)}
          aria-label={NAME[k]}
          className="w-full rounded-xl border border-line bg-surface px-3 py-3 text-base outline-none focus:border-brand disabled:opacity-50"
        >
          <option value="">{NAME[k]} বাছুন</option>
          {(rows[k] ?? []).map((r) => (
            <option key={r.id} value={r.id}>
              {r.name_bn}
            </option>
          ))}
        </Select>
      ))}
    </div>
  );
}
