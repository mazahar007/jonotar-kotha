'use client';

import { useEffect, useState } from 'react';
import Dropdown from '../Dropdown';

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
 * বিভাগ → জেলা → উপজেলা (→ ইউনিয়ন) with "সব" at every level. Lists come from the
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
}: {
  value: AreaValue;
  onChange: (v: AreaValue) => void;
  depth: 'upazila' | 'union';
  allLabel?: string;
  compact?: boolean;
  testId?: string;
  /** name of the narrowest picked area ('' = none) */
  onLabel?: (label: string) => void;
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
