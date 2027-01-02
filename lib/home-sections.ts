/**
 * Home page sections: their order, whether they show, and their heading text.
 * Admin → হোম সেকশন edits this (settings row `home_sections`). Colours are NOT stored:
 * they follow each section's position (see sectionLook), so reordering re-colours the page.
 */

export type BuiltinSectionKey =
  | 'survey'
  | 'reports'
  | 'weather'
  | 'safety'
  | 'map'
  | 'emergency'
  | 'services'
  | 'guide'
  | 'roads'
  | 'social'
  | 'lost'
  | 'bazar'
  | 'jobs'
  | 'rent'
  | 'agro'
  | 'travel'
  | 'community'
  | 'people';

/** Sections the admin adds are `custom-<id>`. */
export type HomeSectionKey = BuiltinSectionKey | `custom-${string}`;
export const isCustom = (k: string): k is `custom-${string}` => /^custom-[a-z0-9]{4,16}$/.test(k);
export const MAX_CUSTOM = 12;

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
  /* ---- only for sections the admin adds ---- */
  /** text under the heading; a blank line starts a new paragraph */
  body?: string;
  /** an https picture or a small saved one (data:image) */
  image?: string;
  image_side?: 'left' | 'right';
  button_text?: string;
  /** a page of the site (/report) or an https link */
  button_link?: string;
}

/** Admin-facing name of each section (not shown on the site). */
export const SECTION_NAMES: Record<BuiltinSectionKey, string> = {
  survey: 'জরিপ',
  reports: 'রিপোর্ট',
  weather: 'আবহাওয়া',
  safety: 'নিরাপত্তা / সেফটি স্কোর',
  map: 'কাছের ম্যাপ',
  emergency: 'জরুরি সাহায্য ব্যানার',
  services: 'সেবা ডিরেক্টরি',
  guide: 'সরকারি সেবার গাইড',
  roads: 'রাস্তার অবস্থা',
  social: 'সোশ্যাল লাইভ',
  lost: 'হারানো-প্রাপ্তি',
  bazar: 'বাজারদর',
  jobs: 'চাকরির বাজার',
  rent: 'বাসা ভাড়া ও টিউশন',
  agro: 'এগ্রো বিজনেস হাব',
  travel: 'ভ্রমণ গাইড',
  community: 'কমিউনিটি',
  people: 'আমার এলাকার মানুষ (শুধু সদস্যদের)',
};

/** The banner has no heading of its own. */
export const NO_HEADING: HomeSectionKey[] = [];

/** Admin-facing name of any section. */
export const sectionName = (s: HomeSectionConfig) =>
  isCustom(s.key) ? `নিজের সেকশন — ${[s.title, s.gradient].filter(Boolean).join(' ') || 'নাম নেই'}` : SECTION_NAMES[s.key as BuiltinSectionKey];

/** A fresh section for the admin to fill in. */
export function newCustomSection(): HomeSectionConfig {
  const id = Math.random().toString(36).slice(2, 10);
  return {
    key: `custom-${id}`,
    visible: true,
    badge: 'নতুন',
    title: 'নতুন সেকশনের',
    gradient: 'শিরোনাম',
    subtext: '',
    stacked: false,
    body: 'এখানে সেকশনের লেখা লিখুন।',
    image: '',
    image_side: 'right',
    button_text: '',
    button_link: '',
  };
}

const IMAGE_MAX = 400_000;
export const cleanImage = (v: unknown): string => {
  if (typeof v !== 'string') return '';
  const t = v.trim();
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(t) && t.length <= IMAGE_MAX) return t;
  return /^https:\/\/\S+$/i.test(t) && t.length <= 2000 ? t : '';
};
export const cleanLink = (v: unknown): string => {
  const t = typeof v === 'string' ? v.trim() : '';
  return /^\/[^\s]*$/.test(t) || /^https:\/\/\S+$/i.test(t) ? t.slice(0, 300) : '';
};

/** The built-in sentences before they were made shorter: a site that saved one of these unchanged gets the new one. */
const WAS: Record<string, string> = {
  survey: 'চলমান জরিপে ভোট দিন — আপনার মতামতই এলাকার উন্নয়নে ভূমিকা রাখে',
  reports: '✅ সমাধান পর্যন্ত নজর — ময়লা, পানি, ড্রেন, নিরাপত্তার মতো স্থায়ী সমস্যা জানান; যাচাই করুন, মন্তব্য দিন, সমাধান হলো কিনা দেখুন।',
  weather: 'নিজের উপজেলার পূর্বাভাস, আবহাওয়া অধিদপ্তরের সতর্কতা, মেঘের ছবি আর বাতাসের মান।',
  safety: 'গত ৯০ দিনের রিপোর্ট ও রোডের অবস্থা থেকে আনুমানিক সেফটি স্কোর — সাথে বিপদের মুহূর্তের সব টুল এক জায়গায়।',
  services: 'জেলা বেছে নিন — হাসপাতাল, থানা, ফায়ার সার্ভিস আর অ্যাম্বুলেন্সের নম্বর এক জায়গায়। জাতীয় হটলাইনগুলো সব জেলাতেই দেখায়।',
  roads: '⏱ গত কয়েক ঘণ্টার আপডেট — কোথায় জ্যাম, পানি জমেছে, বিদ্যুৎ আছে কি নেই; এক ট্যাপে জানুন ও জানান।',
  social: 'এলাকার ফেসবুক গ্রুপ ও পেজের গুরুত্বপূর্ণ আর ভাইরাল পোস্ট — ট্রেন আপডেট থেকে রক্তের প্রয়োজন পর্যন্ত।',
  bazar: 'চাল, ডাল, তেল, পেঁয়াজ, ডিম, মাছের দাম — এলাকার মানুষের জানানো, গতকালের সাথে তুলনাসহ।',
  jobs: 'বিভাগ, জেলা আর উপজেলা ধরে নতুন চাকরির খবর — বেতন, পদ আর আবেদনের শেষ তারিখসহ।',
  agro: 'ফসল বেচা-কেনা, বীজ-সার, যন্ত্র ভাড়া আর কৃষি পরামর্শ — নিজের ইউনিয়ন পর্যন্ত খুঁজে নিন।',
  travel: 'এলাকার দর্শনীয় স্থান: কীভাবে যাবেন, কখন যাবেন, কী দেখবেন।',
  community: 'রিপোর্ট, যাচাই আর সাহায্যে সবচেয়ে সক্রিয় মানুষেরা — আর তাদের কাজের ফলাফল।',
};

/** The built-in home page. */
export const DEFAULT_HOME_SECTIONS: HomeSectionConfig[] = [
  { key: 'survey', visible: true, badge: 'জরিপ', title: 'আপনার এলাকার', gradient: 'জরিপে মত দিন', subtext: 'এলাকার প্রশ্নে ভোট দিন, সাথে সাথে ফল দেখুন।', stacked: true },
  { key: 'reports', visible: true, badge: 'রিপোর্ট', title: 'এলাকার সমস্যা', gradient: 'ও সমাধান', subtext: 'ময়লা, ড্রেন, পানি বা নিরাপত্তার সমস্যা জানান। সমাধান হলো কিনা এখানেই দেখা যায়।', stacked: true },
  { key: 'weather', visible: true, badge: 'আবহাওয়া', title: 'আজকের', gradient: 'আবহাওয়া', subtext: 'আপনার উপজেলার পূর্বাভাস আর আবহাওয়া অধিদপ্তরের সতর্কতা।', stacked: false },
  { key: 'safety', visible: true, badge: 'নিরাপত্তা', title: 'আপনার এলাকা', gradient: 'কতটা নিরাপদ?', subtext: 'বের হওয়ার আগে এলাকার অবস্থা দেখে নিন। বিপদের সময়ের দরকারি বোতামগুলোও এখানে।', stacked: true },
  { key: 'map', visible: true, badge: 'ম্যাপ', title: 'কাছের সবকিছু', gradient: 'ম্যাপে', subtext: 'হাসপাতাল, ফার্মেসি, টেস্ট সেন্টার আর বেড়ানোর জায়গা কোথায়, কত দূরে, কোন পথে।', stacked: false },
  { key: 'emergency', visible: true, badge: '', title: 'জরুরি সাহায্য দরকার?', gradient: '', subtext: 'পুলিশ, ফায়ার সার্ভিস, অ্যাম্বুলেন্স — ২৪/৭ এক ট্যাপে কল করুন। বিপদে পড়লে SOS চাপুন, বিশ্বস্তরা সাথে সাথে জানবে।', stacked: false, button_text: '🆘 জরুরি SOS খুলুন', button_link: '/sos' },
  { key: 'services', visible: true, badge: 'সেবা ডিরেক্টরি', title: 'জরুরি সেবা,', gradient: 'এক ট্যাপে কল', subtext: 'জেলা বেছে হাসপাতাল, থানা, ফায়ার সার্ভিস আর অ্যাম্বুলেন্সে ফোন করুন।', stacked: false },
  { key: 'guide', visible: true, badge: 'সরকারি সেবা', title: 'কাগজ, ফি আর ধাপ', gradient: 'এক জায়গায়', subtext: 'এনআইডি, জন্ম নিবন্ধন আর পাসপোর্ট: কী লাগবে, কত টাকা, কোথায় যাবেন।', stacked: false },
  { key: 'roads', visible: true, badge: 'রাস্তা', title: 'এই মুহূর্তে', gradient: 'রাস্তায়', subtext: 'কোথায় জ্যাম, কোথায় পানি, বিদ্যুৎ আছে কি নেই। দেখুন, এক চাপে জানান।', stacked: true },
  { key: 'social', visible: true, badge: 'সোশ্যাল লাইভ', title: 'সোশ্যাল মিডিয়া', gradient: 'থেকে', subtext: 'এলাকার গ্রুপ আর পেজের দরকারি পোস্ট: ট্রেন, রক্ত, হারানো জিনিস।', stacked: true },
  { key: 'lost', visible: true, badge: 'হারানো-প্রাপ্তি', title: 'হারিয়েছে, না', gradient: 'পাওয়া গেছে?', subtext: 'হারানো মানুষ, কাগজ বা জিনিসের খবর দিন, কুড়িয়ে পেলে জানান।', stacked: false },
  { key: 'bazar', visible: true, badge: 'বাজারদর', title: 'আজকের', gradient: 'বাজারদর', subtext: 'চাল, ডাল, তেল, পেঁয়াজ, মাছের আজকের দাম, গতকালের সাথে মিলিয়ে।', stacked: false },
  { key: 'jobs', visible: true, badge: 'চাকরি', title: 'এলাকার', gradient: 'চাকরির বাজার', subtext: 'নিজের এলাকার কাজ খুঁজুন: বেতন, পদ আর শেষ তারিখসহ।', stacked: false },
  { key: 'rent', visible: true, badge: 'বাসা ও টিউশন', title: 'এলাকায়', gradient: 'বাসা আর শিক্ষক', subtext: 'বাসা, মেস বা টিউশন খুঁজুন। মালিক বা শিক্ষকের সাথে সাইটেই কথা বলুন।', stacked: false },
  { key: 'agro', visible: true, badge: 'কৃষি', title: 'এগ্রো', gradient: 'বিজনেস হাব', subtext: 'আজকের ফসলের দাম, কেনাবেচা, যন্ত্র ভাড়া আর কৃষি পরামর্শ।', stacked: false },
  { key: 'travel', visible: true, badge: 'ভ্রমণ', title: 'ঘুরে আসুন,', gradient: 'ভ্রমণ গাইড', subtext: 'কাছে কোথায় ঘুরতে যাবেন, কীভাবে যাবেন, কখন ভালো লাগবে।', stacked: false },
  { key: 'community', visible: true, badge: 'কমিউনিটি', title: 'এলাকার জন্য যারা', gradient: 'এগিয়ে আসছেন', subtext: 'সবচেয়ে সক্রিয় মানুষেরা আর তাঁদের কাজের ফল।', stacked: true },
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
      if (typeof key !== 'string' || seen.has(key)) continue;
      const o = item as Record<string, unknown>;
      if (isCustom(key)) {
        if (out.filter((x) => isCustom(x.key)).length >= MAX_CUSTOM) continue;
        seen.add(key);
        out.push({
          key,
          visible: typeof o.visible === 'boolean' ? o.visible : true,
          badge: str(o.badge, 40, ''),
          title: str(o.title, 80, ''),
          gradient: str(o.gradient, 80, ''),
          subtext: str(o.subtext, 400, ''),
          stacked: o.stacked === true,
          body: str(o.body, 4000, ''),
          image: cleanImage(o.image),
          image_side: o.image_side === 'left' ? 'left' : 'right',
          button_text: str(o.button_text, 60, ''),
          button_link: cleanLink(o.button_link),
        });
        continue;
      }
      if (!KEYS.includes(key as HomeSectionKey)) continue;
      seen.add(key);
      const d = DEFAULT_HOME_SECTIONS.find((s) => s.key === key)!;
      // the banner saved before it had editable text kept empty title/subtext: show its normal text
      if (key === 'emergency' && !('button_text' in o)) {
        out.push({ ...d, visible: typeof o.visible === 'boolean' ? o.visible : true });
        continue;
      }
      out.push({
        key: d.key,
        visible: typeof o.visible === 'boolean' ? o.visible : true,
        badge: str(o.badge, 40, d.badge),
        title: str(o.title, 80, d.title),
        gradient: str(o.gradient, 80, d.gradient),
        subtext: o.subtext === WAS[d.key] ? d.subtext : str(o.subtext, 400, d.subtext),
        stacked: typeof o.stacked === 'boolean' ? o.stacked : d.stacked,
        // the red banner has a button of its own
        ...(key === 'emergency'
          ? { button_text: str(o.button_text, 60, d.button_text ?? ''), button_link: cleanLink(o.button_link) || d.button_link }
          : {}),
      });
    }
  }
  // a section added to the site later goes right after the one before it in the default order
  // (so চাকরির বাজার lands under বাজারদর even on a site that saved its order earlier)
  DEFAULT_HOME_SECTIONS.forEach((d, i) => {
    if (seen.has(d.key)) return;
    seen.add(d.key);
    let at = out.length;
    for (let j = i - 1; j >= 0; j--) {
      const k = out.findIndex((x) => x.key === DEFAULT_HOME_SECTIONS[j].key);
      if (k >= 0) {
        at = k + 1;
        break;
      }
    }
    out.splice(at, 0, { ...d });
  });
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
