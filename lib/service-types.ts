/** Shared (client-safe) types for the সেবা ডিরেক্টরি. */

export const SERVICE_CATEGORIES = [
  { key: 'hospital', label: 'হাসপাতাল', emoji: '🏥' },
  { key: 'police', label: 'থানা / পুলিশ', emoji: '🚓' },
  { key: 'fire', label: 'ফায়ার সার্ভিস', emoji: '🚒' },
  { key: 'ambulance', label: 'অ্যাম্বুলেন্স', emoji: '🚑' },
  { key: 'other', label: 'অন্যান্য হেল্পলাইন', emoji: '☎️' },
] as const;
export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number]['key'];

export interface Service {
  id: number;
  category: ServiceCategory;
  name: string;
  phone: string;
  address: string;
  division_id: number | null;
  district_id: number | null;
  is_24h: boolean;
  sort_order: number;
  created_at: string;
  /** Resolved for display. */
  district_name?: string | null;
}

