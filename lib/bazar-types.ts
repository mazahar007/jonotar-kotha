/** Shared (client-safe) types for আজকের বাজারদর. */

export const BAZAR_CATEGORIES = ['চাল-ডাল-আটা', 'তেল-চিনি-লবণ', 'সবজি', 'ডিম-দুধ', 'মাছ-মাংস', 'মসলা', 'অন্যান্য'];
export const BAZAR_UNITS = ['কেজি', 'লিটার', 'হালি', 'ডজন', 'পিস', '১০০ গ্রাম', 'আঁটি'];

export interface MarketItem {
  id: number;
  name: string;
  unit: string;
  category: string;
  sort_order: number;
  is_active: boolean;
}

export interface Market {
  id: number;
  name: string;
  division_id?: number | null;
  district_id: number | null;
  upazila_id?: number | null;
  union_id?: number | null;
  /** "ইউনিয়ন, উপজেলা, জেলা" — saved when the admin picks the area */
  area_label?: string;
  sort_order: number;
  district_name?: string | null;
}

/** The place a price board is for (narrowest level wins). */
export interface BazarArea {
  division?: number | null;
  district?: number | null;
  upazila?: number | null;
  union?: number | null;
}

/** One item's price at one market (market_id null = all markets together). */
export interface PriceSummary {
  item_id: number;
  market_id: number | null;
  /** Median of the last 24 h (null = nobody reported today). */
  today: number | null;
  /** Median of 24–48 h ago, for the ▲▼ change. */
  yesterday: number | null;
  /** Spread of today's reports. */
  min: number | null;
  max: number | null;
  count: number;
  last_at: string | null;
  /** When nothing came in today, the latest known median (up to 7 days old). */
  last_known: number | null;
  last_known_at: string | null;
}

export interface BazarData {
  items: MarketItem[];
  markets: Market[];
  summaries: PriceSummary[];
  needs_sql?: boolean;
  is_demo?: boolean;
}

export interface PriceReport {
  id: number;
  item_id: number;
  market_id: number;
  price: number;
  member_id: number | null;
  by_admin: boolean;
  created_at: string;
  item_name?: string;
  market_name?: string;
  member_name?: string | null;
}
