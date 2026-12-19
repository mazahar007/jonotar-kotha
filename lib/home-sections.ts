/**
 * Home page sections: their order, whether they show, and their heading text.
 * Admin → হোম সেকশন edits this (settings row `home_sections`). Colours are NOT stored:
 * they follow each section's position (see sectionLook), so reordering re-colours the page.
 */

export type HomeSectionKey =
  | 'survey'
  | 'reports'
  | 'safety'
  | 'emergency'
  | 'services'
  | 'roads'
  | 'social'
  | 'bazar'
  | 'community'
  | 'people';

export interface HomeSectionConfig {
  key: HomeSectionKey;
  visible: boolean;
  badge: string;
  title: string;
  /** second part of the headline, in the brand gradient */
  gradient: string;
  subtext: string;
  /** true = the gradient part on its own (second) line */
  stacked: boolean;
}

/** Admin-facing name of each section (not shown on the site). */
export const SECTION_NAMES: Record<HomeSectionKey, string> = {
  survey: 'জরিপ',
  reports: 'রিপোর্ট',
  safety: 'নিরাপত্তা / সেফটি স্কোর',
  emergency: 'জরুরি সাহায্য ব্যানার',
  services: 'সেবা ডিরেক্টরি',
  roads: 'রাস্তার অবস্থা',
  social: 'সোশ্যাল লাইভ',
  bazar: 'বাজারদর',
  community: 'কমিউনিটি',
  people: 'আমার এলাকার মানুষ (শুধু সদস্যদের)',
};

/** The banner has no heading of its own. */
export const NO_HEADING: HomeSectionKey[] = ['emergency'];

/** Today's site, as it was before this setting existed. */
export const DEFAULT_HOME_SECTIONS: HomeSectionConfig[] = [
  { key: 'survey', visible: true, badge: 'জরিপ', title: 'আপনার এলাকার', gradient: 'জরিপে মত দিন', subtext: 'চলমান জরিপে ভোট দিন — আপনার মতামতই এলাকার উন্নয়নে ভূমিকা রাখে', stacked: true },
  { key: 'reports', visible: true, badge: 'রিপোর্ট', title: 'এলাকার সমস্যা', gradient: 'ও সমাধান', subtext: '✅ সমাধান পর্যন্ত নজর — ময়লা, পানি, ড্রেন, নিরাপত্তার মতো স্থায়ী সমস্যা জানান; যাচাই করুন, মন্তব্য দিন, সমাধান হলো কিনা দেখুন।', stacked: true },
  { key: 'safety', visible: true, badge: 'নিরাপত্তা', title: 'আপনার এলাকা', gradient: 'কতটা নিরাপদ?', subtext: 'গত ৯০ দিনের রিপোর্ট ও রোডের অবস্থা থেকে আনুমানিক সেফটি স্কোর — সাথে বিপদের মুহূর্তের সব টুল এক জায়গায়।', stacked: true },
  { key: 'emergency', visible: true, badge: '', title: '', gradient: '', subtext: '', stacked: false },
  { key: 'services', visible: true, badge: 'সেবা ডিরেক্টরি', title: 'জরুরি সেবা,', gradient: 'এক ট্যাপে কল', subtext: 'জেলা বেছে নিন — হাসপাতাল, থানা, ফায়ার সার্ভিস আর অ্যাম্বুলেন্সের নম্বর এক জায়গায়। জাতীয় হটলাইনগুলো সব জেলাতেই দেখায়।', stacked: false },
  { key: 'roads', visible: true, badge: 'রাস্তা', title: 'এই মুহূর্তে', gradient: 'রাস্তায়', subtext: '⏱ গত কয়েক ঘণ্টার আপডেট — কোথায় জ্যাম, পানি জমেছে, বিদ্যুৎ আছে কি নেই; এক ট্যাপে জানুন ও জানান।', stacked: true },
  { key: 'social', visible: true, badge: 'সোশ্যাল লাইভ', title: 'সোশ্যাল মিডিয়া', gradient: 'থেকে', subtext: 'এলাকার ফেসবুক গ্রুপ ও পেজের গুরুত্বপূর্ণ আর ভাইরাল পোস্ট — ট্রেন আপডেট থেকে রক্তের প্রয়োজন পর্যন্ত।', stacked: true },
  { key: 'bazar', visible: true, badge: 'বাজারদর', title: 'আজকের', gradient: 'বাজারদর', subtext: 'চাল, ডাল, তেল, পেঁয়াজ, ডিম, মাছের দাম — এলাকার মানুষের জানানো, গতকালের সাথে তুলনাসহ।', stacked: false },
  { key: 'community', visible: true, badge: 'কমিউনিটি', title: 'এলাকার জন্য যারা', gradient: 'এগিয়ে আসছেন', subtext: 'রিপোর্ট, যাচাই আর সাহায্যে সবচেয়ে সক্রিয় মানুষেরা — আর তাদের কাজের ফলাফল।', stacked: true },
  { key: 'people', visible: true, badge: 'সদস্য', title: 'আমার এলাকার', gradient: 'মানুষ', subtext: '{এলাকা} — নিজ এলাকার কে এলাকায় আছেন, কে বাইরে। শুধু যারা “দেখান” চালু রেখেছেন তাদের নাম দেখায়।', stacked: true },
];

const KEYS = DEFAULT_HOME_SECTIONS.map((s) => s.key);
const str = (v: unknown, max: number, fallback: string) => (typeof v === 'string' ? v.trim().slice(0, max) : fallback);

/** Any stored value → a clean, complete list: known keys once each, sections added later appear at the end. */
export function cleanHomeSections(raw: unknown): HomeSectionConfig[] {
  let list: unknown = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch {
      list = null;
    }
  }
  const out: HomeSectionConfig[] = [];
  const seen = new Set<string>();
  if (Array.isArray(list)) {
    for (const item of list) {
      const key = (item as { key?: unknown })?.key;
      if (typeof key !== 'string' || !KEYS.includes(key as HomeSectionKey) || seen.has(key)) continue;
      seen.add(key);
      const d = DEFAULT_HOME_SECTIONS.find((s) => s.key === key)!;
      const o = item as Record<string, unknown>;
      out.push({
        key: d.key,
        visible: typeof o.visible === 'boolean' ? o.visible : true,
        badge: str(o.badge, 40, d.badge),
        title: str(o.title, 80, d.title),
        gradient: str(o.gradient, 80, d.gradient),
        subtext: str(o.subtext, 400, d.subtext),
        stacked: typeof o.stacked === 'boolean' ? o.stacked : d.stacked,
      });
    }
  }
  for (const d of DEFAULT_HOME_SECTIONS) if (!seen.has(d.key)) out.push({ ...d });
  return out;
}

export type BadgeColor = 'violet' | 'emerald' | 'amber' | 'red' | 'teal';
export type OrbTone = 'brand' | 'violet' | 'teal';
export type OrbPos = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'mid-left';

export interface SectionLook {
  band: boolean;
  tone: OrbTone;
  orb: OrbPos;
  badge: BadgeColor;
}

const TONES: OrbTone[] = ['brand', 'violet', 'teal'];
const ORBS: OrbPos[] = ['top-left', 'mid-left', 'bottom-right', 'top-right'];
const BADGES: BadgeColor[] = ['violet', 'emerald', 'amber', 'teal'];

/**
 * Colours by position among the coloured sections (the banner is skipped): tinted band on every
 * other section, the glow colour and corner and the badge colour rotate — so any order looks
 * balanced and neighbours never match.
 */
export function sectionLook(position: number): SectionLook {
  return {
    band: position % 2 === 0,
    tone: TONES[position % TONES.length],
    orb: ORBS[position % ORBS.length],
    badge: BADGES[position % BADGES.length],
  };
}
