import { MAP_KINDS } from './map-kinds';

/** What the map can show (client-safe). Places of the first five come from the site's own lists; the rest are the live pins. */
export interface MapLayer {
  key: string;
  label: string;
  /** one of them, for a card */
  one: string;
  color: string;
  emoji: string;
  /** fetched square by square, only when zoomed in this far */
  tiled?: boolean;
}
export const LAYERS: MapLayer[] = [
  { key: 'hospital', label: 'হাসপাতাল', one: 'হাসপাতাল', color: '#dc2626', emoji: '🏥', tiled: true },
  { key: 'clinic', label: 'ক্লিনিক ও স্বাস্থ্যকেন্দ্র', one: 'ক্লিনিক বা স্বাস্থ্যকেন্দ্র', color: '#0d9488', emoji: '🩺', tiled: true },
  { key: 'diagnostic', label: 'টেস্ট সেন্টার', one: 'ডায়াগনস্টিক সেন্টার', color: '#7c3aed', emoji: '🧪', tiled: true },
  { key: 'pharmacy', label: 'ফার্মেসি', one: 'ফার্মেসি', color: '#15803d', emoji: '💊', tiled: true },
  { key: 'travel', label: 'বেড়ানোর জায়গা', one: 'বেড়ানোর জায়গা', color: '#b45309', emoji: '🏞️' },
  ...MAP_KINDS.map((k) => ({ key: k.key, label: k.key === 'flood' ? 'বন্যা' : k.label, one: k.key === 'flood' ? 'বন্যার খবর' : k.label, color: k.color, emoji: k.emoji })),
];
export const LAYER: Record<string, MapLayer> = Object.fromEntries(LAYERS.map((l) => [l.key, l]));
export const DEFAULT_LAYERS = LAYERS.filter((l) => l.key !== 'clinic' && l.key !== 'diagnostic').map((l) => l.key);

export interface Pt {
  id: string;
  layer: string;
  name: string;
  lat: number;
  lng: number;
  /** area, or what kind of place */
  sub?: string;
  text?: string;
  /** the spot is a town or union centre, not the door */
  approx?: boolean;
}

/** The squares the lists are cut into (web-map squares of zoom 11, about 18 km across). */
export const TILE_Z = 11;
const N = 2 ** TILE_Z;
export const tileOf = (lat: number, lng: number): [number, number] => [
  Math.floor(((lng + 180) / 360) * N),
  Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N),
];
const latOf = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / N))) * 180) / Math.PI;
export const tileBox = (x: number, y: number) => ({ w: (x / N) * 360 - 180, e: ((x + 1) / N) * 360 - 180, n: latOf(y), s: latOf(y + 1) });

export function kmBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const p = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * p) / 2) ** 2 + Math.cos(a.lat * p) * Math.cos(b.lat * p) * Math.sin(((b.lng - a.lng) * p) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** [layer letter, id, name, area, lat, lng, approx 0/1] : one place on the wire */
export type Wire = [string, string | number, string, string, number, number, 0 | 1];
const LETTER: Record<string, string> = { h: 'hospital', c: 'clinic', d: 'diagnostic', p: 'pharmacy' };
export const fromWire = (w: Wire): Pt => ({ id: `${w[0]}${w[1]}`, layer: LETTER[w[0]] ?? 'hospital', name: w[2], sub: w[3] || undefined, lat: w[4], lng: w[5], approx: !!w[6] });
