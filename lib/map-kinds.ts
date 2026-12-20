/** The kinds of pin on the live map (client-safe). */
export interface MapKind {
  key: string;
  label: string;
  color: string;
  emoji: string;
  /** a pin of this kind fades out by itself after this many days (null = stays) */
  days: number | null;
}

export const MAP_KINDS: MapKind[] = [
  { key: 'flood', label: 'বন্যা স্তর', color: '#0ea5e9', emoji: '🌊', days: 30 },
  { key: 'women_safety', label: 'নারী নিরাপত্তা', color: '#ec4899', emoji: '🛡️', days: null },
  { key: 'road_broken', label: 'রাস্তা ভাঙা', color: '#f97316', emoji: '🚧', days: 90 },
  { key: 'shelter', label: 'নিরাপদ আশ্রয়', color: '#10b981', emoji: '🏠', days: null },
  { key: 'volunteer', label: 'স্বেচ্ছাসেবক', color: '#8b5cf6', emoji: '🙋', days: null },
];

export const KIND_COLOR: Record<string, string> = Object.fromEntries(MAP_KINDS.map((k) => [k.key, k.color]));
export const kindInfo = (key: string) => MAP_KINDS.find((k) => k.key === key) ?? MAP_KINDS[3];

/** Bangladesh's bounding box — a pin outside it is a typo or a mis-tap. */
export const BD_BOUNDS = { south: 20.5, north: 26.7, west: 88.0, east: 92.8 };
export const inBangladesh = (lat: number, lng: number) => lat >= BD_BOUNDS.south && lat <= BD_BOUNDS.north && lng >= BD_BOUNDS.west && lng <= BD_BOUNDS.east;
