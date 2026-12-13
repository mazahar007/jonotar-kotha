'use client';

import { useEffect, useState } from 'react';
import Select from './Select';

interface Opt {
  id: number;
  name_bn: string;
}

export interface DistrictValue {
  division_id: number | null;
  district_id: number | null;
}

const selectCls =
  'w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-brand disabled:opacity-50';

/**
 * Phase 30 — two-level বিভাগ → জেলা picker (the social feed is district-wise;
 * the full 5-level LocationPicker is more than it needs). `allLabel` makes
 * "সব" a valid choice at each level (filters); without it the user must pick.
 */
export default function DistrictPicker({
  value,
  onChange,
  allLabel,
}: {
  value: DistrictValue;
  onChange: (v: DistrictValue) => void;
  allLabel?: { division: string; district: string };
}) {
  const [divisions, setDivisions] = useState<Opt[]>([]);
  const [districts, setDistricts] = useState<Opt[]>([]);

  useEffect(() => {
    fetch('/api/locations/divisions')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => Array.isArray(d) && setDivisions(d))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!value.division_id) {
      setDistricts([]);
      return;
    }
    fetch(`/api/locations/districts?division_id=${value.division_id}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => Array.isArray(d) && setDistricts(d))
      .catch(() => {});
  }, [value.division_id]);

  const num = (v: string) => (v === '' ? null : Number(v));

  return (
    <div className="grid grid-cols-2 gap-2">
      <Select
        aria-label="বিভাগ"
        className={selectCls}
        value={value.division_id ?? ''}
        onChange={(e) => onChange({ division_id: num(e.target.value), district_id: null })}
      >
        <option value="">{allLabel?.division ?? 'বিভাগ বেছে নিন'}</option>
        {divisions.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name_bn}
          </option>
        ))}
      </Select>
      <Select
        aria-label="জেলা"
        className={selectCls}
        value={value.district_id ?? ''}
        disabled={!value.division_id}
        onChange={(e) => onChange({ ...value, district_id: num(e.target.value) })}
      >
        <option value="">{allLabel?.district ?? 'জেলা বেছে নিন'}</option>
        {districts.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name_bn}
          </option>
        ))}
      </Select>
    </div>
  );
}
