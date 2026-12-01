/**
 * Phase 30 — সোশ্যাল মিডিয়া লাইভ পোস্ট: shared types + labels (client-safe,
 * no server imports). Data access lives in lib/social-posts.ts.
 */

export type SocialPlatform = 'facebook' | 'youtube' | 'tiktok' | 'x' | 'other';

export type SocialCategory =
  | 'train'
  | 'info_request'
  | 'blood'
  | 'traffic'
  | 'safety'
  | 'lost_found'
  | 'weather'
  | 'notice'
  | 'other';

export interface SocialPost {
  id: number;
  platform: SocialPlatform;
  source_name: string;
  source_url: string | null;
  post_url: string | null;
  author_name: string | null;
  excerpt: string;
  screenshot_url: string | null;
  category: SocialCategory;
  division_id: number | null;
  district_id: number | null;
  district_name: string | null;
  is_important: boolean;
  is_viral: boolean;
  status: 'published' | 'pending';
  submitted_by: number | null;
  posted_at: string;
  created_at: string;
  /** Demo-mode sample (no database) — the UI labels it "নমুনা". */
  is_demo?: boolean;
}

export const SOCIAL_CATEGORIES: { key: SocialCategory; label: string; emoji: string; tone: string }[] = [
  { key: 'train', label: 'ট্রেন আপডেট', emoji: '🚆', tone: 'bg-sky-500/10 text-sky-300 ring-sky-500/25' },
  { key: 'info_request', label: 'তথ্য জানতে চাওয়া', emoji: '❓', tone: 'bg-violet-500/10 text-violet-300 ring-violet-500/25' },
  { key: 'blood', label: 'রক্তের প্রয়োজন', emoji: '🩸', tone: 'bg-red-500/10 text-red-300 ring-red-500/25' },
  { key: 'traffic', label: 'যানজট ও রাস্তা', emoji: '🚦', tone: 'bg-amber-500/10 text-amber-300 ring-amber-500/25' },
  { key: 'safety', label: 'নিরাপত্তা সতর্কতা', emoji: '⚠️', tone: 'bg-orange-500/10 text-amber-300 ring-orange-500/25' },
  { key: 'lost_found', label: 'হারানো-প্রাপ্তি', emoji: '🔎', tone: 'bg-teal-500/10 text-teal-300 ring-teal-500/25' },
  { key: 'weather', label: 'আবহাওয়া ও বন্যা', emoji: '🌧️', tone: 'bg-blue-500/10 text-blue-300 ring-blue-500/25' },
  { key: 'notice', label: 'নোটিশ ও ঘোষণা', emoji: '📢', tone: 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/25' },
  { key: 'other', label: 'অন্যান্য', emoji: '💬', tone: 'bg-slate-500/10 text-ink-soft ring-slate-500/25' },
];

export const SOCIAL_PLATFORMS: { key: SocialPlatform; label: string; color: string }[] = [
  { key: 'facebook', label: 'Facebook', color: '#1877F2' },
  { key: 'youtube', label: 'YouTube', color: '#FF0033' },
  { key: 'tiktok', label: 'TikTok', color: '#111827' },
  { key: 'x', label: 'X', color: '#0f172a' },
  { key: 'other', label: 'অন্যান্য', color: '#64748b' },
];

export const categoryOf = (k: string) => SOCIAL_CATEGORIES.find((c) => c.key === k) ?? SOCIAL_CATEGORIES[SOCIAL_CATEGORIES.length - 1];
export const platformOf = (k: string) => SOCIAL_PLATFORMS.find((p) => p.key === k) ?? SOCIAL_PLATFORMS[SOCIAL_PLATFORMS.length - 1];

/** Home section window: "সর্বশেষ ১২ ঘণ্টা". */
export const LIVE_WINDOW_HOURS = 12;
