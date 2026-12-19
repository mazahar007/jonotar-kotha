/**
 * The published টেস্টের খরচ and ফার্মেসি lists live in data files (data/*.json), so the admin cannot edit
 * them in place. Instead each row can carry an override (settings row `health_overrides`):
 * hidden (মুছুন), verified (✓ যাচাই) and corrected fields (এডিট). Applied when the lists are read.
 */
export type OvKind = 'test' | 'pharmacy';

export interface Ov {
  hidden?: boolean;
  /** ISO time the admin checked this row */
  verified?: string;
  name?: string;
  price?: number;
  offer_price?: number | null;
  upazila?: string;
  union?: string;
  address?: string;
}
export type HealthOverrides = Record<OvKind, Record<string, Ov>>;

export const EMPTY_OVERRIDES = (): HealthOverrides => ({ test: {}, pharmacy: {} });

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : undefined);
const money = (v: unknown) => {
  const n = Number(v);
  return v !== '' && v !== null && Number.isFinite(n) && n >= 0 && n < 1e8 ? Math.round(n * 100) / 100 : undefined;
};

/** Only known fields, right types, sane sizes. */
export function cleanPatch(kind: OvKind, p: unknown): Ov {
  const o = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
  const out: Ov = {};
  if (o.hidden === true) out.hidden = true;
  if (typeof o.verified === 'string' && !Number.isNaN(Date.parse(o.verified))) out.verified = new Date(o.verified).toISOString();
  const name = text(o.name, 160);
  if (name) out.name = name;
  if (kind === 'test') {
    const price = money(o.price);
    if (price !== undefined) out.price = price;
    if (o.offer_price === null || o.offer_price === '') out.offer_price = null;
    else {
      const off = money(o.offer_price);
      if (off !== undefined) out.offer_price = off;
    }
  } else {
    for (const k of ['upazila', 'union', 'address'] as const) {
      const v = text(o[k], 200);
      if (v !== undefined) out[k] = v;
    }
  }
  return out;
}

export function cleanOverrides(raw: unknown): HealthOverrides {
  let v: unknown = raw;
  if (typeof raw === 'string') {
    try {
      v = JSON.parse(raw);
    } catch {
      v = null;
    }
  }
  const out = EMPTY_OVERRIDES();
  const src = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  for (const kind of ['test', 'pharmacy'] as const) {
    const m = (src[kind] && typeof src[kind] === 'object' ? src[kind] : {}) as Record<string, unknown>;
    for (const [id, p] of Object.entries(m)) if (/^\d+$/.test(id)) out[kind][id] = cleanPatch(kind, p);
  }
  return out;
}

/** how many rows of this kind are hidden */
export const hiddenCount = (m: Record<string, Ov>) => Object.values(m).filter((o) => o.hidden).length;

export const isEdited = (o?: Ov) => !!o && (o.name !== undefined || o.price !== undefined || o.offer_price !== undefined || o.upazila !== undefined || o.union !== undefined || o.address !== undefined);
