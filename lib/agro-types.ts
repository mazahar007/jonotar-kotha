import type { Listing } from './listings-types';
/** Shared (client-safe) types for the এগ্রো বিজনেস হাব extras (schema-v34-agro-hub.sql). */

export const QA_TOPICS = [
  { key: 'রোগ', emoji: '🦠' },
  { key: 'পোকা', emoji: '🐛' },
  { key: 'সার ও মাটি', emoji: '🧪' },
  { key: 'বীজ ও চারা', emoji: '🌱' },
  { key: 'সেচ', emoji: '💧' },
  { key: 'গবাদিপশু', emoji: '🐄' },
  { key: 'হাঁস-মুরগি', emoji: '🐔' },
  { key: 'মাছ চাষ', emoji: '🐟' },
  { key: 'অন্যান্য', emoji: '❓' },
];

export const ALERT_KINDS = [
  { key: 'বীজ বোনা', emoji: '🌱' },
  { key: 'সার দেওয়া', emoji: '🧪' },
  { key: 'সেচ', emoji: '💧' },
  { key: 'রোগ-পোকা', emoji: '🐛' },
  { key: 'বন্যা', emoji: '🌊' },
  { key: 'খরা', emoji: '☀️' },
  { key: 'ঝড়-শিলাবৃষ্টি', emoji: '⛈️' },
  { key: 'ফসল কাটা', emoji: '🌾' },
  { key: 'পরামর্শ', emoji: '📢' },
];

export interface Question {
  id: number;
  member_id: number | null;
  topic: string;
  crop: string;
  title: string;
  body: string;
  image: string | null;
  area_label: string;
  status: 'approved' | 'hidden';
  answers: number;
  expert_answered: boolean;
  created_at: string;
  asker?: string | null;
}

export interface Answer {
  id: number;
  question_id: number;
  member_id: number | null;
  by_admin: boolean;
  expert: boolean;
  expert_title: string | null;
  body: string;
  helpful: number;
  status: 'approved' | 'hidden';
  created_at: string;
  author?: string | null;
  /** the viewer marked it helpful */
  voted?: boolean;
}

export interface Booking {
  id: number;
  listing_id: number;
  owner_id: number | null;
  requester_id: number;
  date_from: string;
  date_to: string;
  note: string;
  status: 'requested' | 'accepted' | 'declined' | 'cancelled';
  created_at: string;
  listing_title?: string;
  requester_name?: string | null;
  owner_name?: string | null;
}

export interface AgroAlert {
  id: number;
  kind: string;
  severity: 'info' | 'warning' | 'danger';
  title: string;
  body: string;
  division_id: number | null;
  district_id: number | null;
  upazila_id: number | null;
  area_label: string;
  starts_at: string;
  ends_at: string | null;
  pushed: boolean;
  created_at: string;
}

export interface SellerInfo {
  member_id: number;
  name: string | null;
  verified: boolean;
  avg: number | null;
  count: number;
  recent: { stars: number; comment: string; created_at: string; rater: string | null }[];
  /** how many 1★..5★ ratings (index 0 = 1★) */
  dist: number[];
}

/** The member's own agro corner in the dashboard. */
export interface MyAgroHub {
  stats: { avg: number | null; count: number; verified: boolean; dist: number[] };
  ads: Listing[];
  ratings: { id: number; stars: number; comment: string; created_at: string; rater: string | null; rater_id: number; listing_id: number; listing_title: string | null }[];
  questions: { id: number; title: string; status: string; answers: number; expert_answered: boolean; created_at: string }[];
  bookings: { sent: number; received: number; pending: number };
}

/** Everything a listing's detail sheet needs beyond the listing itself. */
export interface AgroMeta {
  seller: SellerInfo | null;
  /** accepted bookings from today on (machine rental) */
  booked: { from: string; to: string }[];
  coop: { total: number; members: number; mine: number | null } | null;
  my_rating: number | null;
  my_booking: Booking | null;
  is_owner: boolean;
}
