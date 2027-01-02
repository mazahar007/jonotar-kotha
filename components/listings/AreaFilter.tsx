'use client';

import { useEffect, useState } from 'react';
import Dropdown from '../Dropdown';
import AreaPicker from '../ui/AreaPicker';

export interface AreaValue {
  division: number | null;
  district: number | null;
  upazila: number | null;
  union: number | null;
}
export const NO_AREA: AreaValue = { division: null, district: null, upazila: null, union: null };

type Node = { id: number; name_bn: string };
const cache = new Map<string, Promise<Node[]>>();
function list(url: string): Promise<Node[]> {
  if (!cache.has(url))
    cache.set(
      url,
      fetch(url)
        .then((r) => (r.ok ? r.json() : []))
        .then((d) => (Array.isArray(d) ? (d as Node[]) : []))
        .catch(() => [])
    );
  return cache.get(url)!;
}

/**
 * বিভাগ → জেলা → উপজেলা (→ ইউনিয়ন) with "সব" at every level. Lists get one button that opens
 * the step-by-step picker; forms (`compact`) keep the four dropdowns in place. Lists come from the
 * CDN-cached location API and are kept per page view, so changing a level is instant.
 */
export default function AreaFilter({
  value,
  onChange,
  depth,
  allLabel = 'সব',
  compact = false,
  testId,
  onLabel,
  onReset,
}: {
  value: AreaValue;
  onChange: (v: AreaValue) => void;
  depth: 'upazila' | 'union';
  allLabel?: string;
  compact?: boolean;
  testId?: string;
  /** name of the narrowest picked area ('' = none) */
  onLabel?: (label: string) => void;
  /** back to the member's own area (picker only) */
  onReset?: () => void;
}) {
  const [divs, setDivs] = useState<Node[]>([]);
  const [dists, setDists] = useState<Node[]>([]);
  const [upas, setUpas] = useState<Node[]>([]);
  const [unis, setUnis] = useState<Node[]>([]);

  useEffect(() => {
    list('/api/locations/divisions').then(setDivs);
  }, []);
  useEffect(() => {
    if (value.division) list(`/api/locations/districts?division_id=${value.division}`).then(setDists);
    else setDists([]);
  }, [value.division]);
  useEffect(() => {
    if (value.district) list(`/api/locations/upazilas?district_id=${value.district}`).then(setUpas);
    else setUpas([]);
  }, [value.district]);
  useEffect(() => {
    if (depth === 'union' && value.upazila) list(`/api/locations/unions?upazila_id=${value.upazila}`).then(setUnis);
    else setUnis([]);
  }, [value.upazila, depth]);

  useEffect(() => {
    if (!onLabel) return;
    const name = (xs: Node[], id: number | null) => (id ? xs.find((x) => x.id === id)?.name_bn ?? '' : '');
    onLabel(name(unis, value.union) || name(upas, value.upazila) || name(dists, value.district) || name(divs, value.division));
  }, [onLabel, value, divs, dists, upas, unis]);

  const opt = (xs: Node[], all: string) => [{ value: '', label: all }, ...xs.map((x) => ({ value: String(x.id), label: x.name_bn }))];
  const n = (v: string) => (v ? Number(v) : null);
  if (!compact) {
    const ids = [value.division, value.district, value.upazila, value.union];
    const keys = ['division', 'district', 'upazila', 'union'] as const;
    return (
      <AreaPicker
        testId={testId}
        onReset={onReset}
        levels={[
          { name: 'বিভাগ', xs: divs },
          { name: 'জেলা', xs: dists },
          { name: 'উপজেলা', xs: upas },
          { name: 'ইউনিয়ন', xs: unis },
        ]
          .slice(0, depth === 'union' ? 4 : 3)
          .map((l, i) => ({ name: l.name, value: ids[i] ? String(ids[i]) : null, options: l.xs.map((x) => ({ value: String(x.id), label: x.name_bn })) }))}
        onPick={(i, v) => {
          const next = { ...value };
          keys.forEach((k, j) => {
            if (j === i) next[k] = v ? Number(v) : null;
            if (j > i) next[k] = null;
          });
          onChange(next);
        }}
      />
    );
  }
  const cls = `min-w-0 ${depth === 'union' ? 'sm:w-44' : 'sm:w-52'}`;

  return (
    <div className={`grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center`} data-testid={testId}>
      <Dropdown compact={compact} label="বিভাগ" className={cls} value={value.division ? String(value.division) : ''} onChange={(v) => onChange({ division: n(v), district: null, upazila: null, union: null })} options={opt(divs, `${allLabel} বিভাগ`)} />
      <Dropdown compact={compact} label="জেলা" className={cls} disabled={!value.division} value={value.district ? String(value.district) : ''} onChange={(v) => onChange({ ...value, district: n(v), upazila: null, union: null })} options={opt(dists, value.division ? `${allLabel} জেলা` : 'আগে বিভাগ')} />
      <Dropdown compact={compact} label="উপজেলা" className={cls} disabled={!value.district} value={value.upazila ? String(value.upazila) : ''} onChange={(v) => onChange({ ...value, upazila: n(v), union: null })} options={opt(upas, value.district ? `${allLabel} উপজেলা` : 'আগে জেলা')} />
      {depth === 'union' && (
        <Dropdown compact={compact} label="ইউনিয়ন" className={cls} disabled={!value.upazila} value={value.union ? String(value.union) : ''} onChange={(v) => onChange({ ...value, union: n(v) })} options={opt(unis, value.upazila ? `${allLabel} ইউনিয়ন` : 'আগে উপজেলা')} />
      )}
    </div>
  );
}
