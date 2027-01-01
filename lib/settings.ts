import { getSupabase } from './supabase';

/**
 * Phase 21aj — site settings: the last hardcoded site content, now
 * manageable from the admin panel (/admin → সেটিংস). Supabase first;
 * ANY failure falls back to an in-memory demo store seeded with the
 * current live values, so the site never breaks — same pattern as
 * lib/otp.ts and lib/store.ts. NOTE: like all other data, settings edits
 * persist across deploys only once Supabase is connected.
 */

export interface EmergencyNumber {
  name: string;
  number: string;
}

export interface SiteSettings {
  site_name: string;
  /** footer line; {year} becomes the current year */
  footer_text: string;
  /** text under the logo on the footer's left side */
  footer_blurb: string;
  /** line height of every big headline, e.g. '1.2' (admin → হোম সেকশন) */
  heading_lh: string;
  /** '1' = show the date/clock bar above the header, '0' = hide it */
  show_clock: string;
  /** the theme visitors see first: 'dark' | 'light' | 'system' (follow the phone/computer) */
  theme_default: string;
  /** '1' = visitors may switch dark/light (their choice is remembered); '0' = everyone sees theme_default */
  theme_switch: string;
  /** changes whenever the admin changes the theme settings; browsers drop their own saved choice when it changes */
  theme_rev: string;
  /** seconds the hero ring's light takes for one turn (5–120) */
  orbit_seconds: string;
  hero_badge: string;
  hero_line1: string;
  hero_line2: string;
  hero_line3: string;
  hero_subtext: string;
  hero_pills: string[];
  /** small green word in the badge ('' hides it) */
  hero_live: string;
  /** the two big buttons: text + where they go (a page like /report, or an https link) */
  hero_cta1_text: string;
  hero_cta1_link: string;
  hero_cta2_text: string;
  hero_cta2_link: string;
  /** the 📍 line under the buttons: bold place + note ('' both hides the line) */
  hero_place: string;
  hero_place_note: string;
  emergency_numbers: EmergencyNumber[];
}

/** Exact values currently hardcoded on the live site — the visual default. */
export const DEFAULT_SETTINGS: SiteSettings = {
  site_name: 'জনতার কথা',
  footer_text: 'Jonotar Kotha | জনতার কথা {year}',
  footer_blurb: 'ময়মনসিংহের নাগরিক নিরাপত্তা ও সমস্যা রিপোর্টিং প্ল্যাটফর্ম। সমস্যা জানান, রোডের অবস্থা দেখুন, জরুরি মুহূর্তে SOS — সব এক জায়গায়।',
  heading_lh: '1.2',
  show_clock: '1',
  theme_default: 'dark',
  theme_switch: '1',
  theme_rev: '0',
  orbit_seconds: '30',
  hero_badge: 'সেবা চালু আছে আপনার এলাকায়',
  hero_line1: 'জনতার কথা',
  hero_line2: 'আপনার এলাকার',
  hero_line3: 'ডিজিটাল প্ল্যাটফর্ম',
  hero_subtext:
    'সমস্যা জানান, রোডের অবস্থা দেখুন, জরুরি SOS — সব এক অ্যাপে। গ্রাম থেকে শহর, আমরা আছি সবখানে।',
  hero_pills: ['বেনামী রিপোর্ট', 'লাইভ SOS', 'সম্পূর্ণ ফ্রি', 'রোড আপডেট'],
  hero_live: 'লাইভ',
  hero_cta1_text: '📝 রিপোর্ট করুন',
  hero_cta1_link: '/report',
  hero_cta2_text: '🆘 জরুরি SOS',
  hero_cta2_link: '/sos',
  hero_place: 'ময়মনসিংহ সদর',
  hero_place_note: '১২টি ইউনিয়ন কভারেজ',
  emergency_numbers: [
    { name: 'জাতীয় জরুরি সেবা', number: '999' },
    { name: 'নারী নির্যাতন প্রতিরোধ', number: '109' },
    { name: 'সরকারি তথ্য ও সেবা', number: '333' },
  ],
};

const STRING_KEYS = [
  'site_name',
  'footer_text',
  'footer_blurb',
  'heading_lh',
  'show_clock',
  'theme_default',
  'theme_switch',
  'theme_rev',
  'orbit_seconds',
  'hero_badge',
  'hero_line1',
  'hero_line2',
  'hero_line3',
  'hero_subtext',
  'hero_live',
  'hero_cta1_text',
  'hero_cta1_link',
  'hero_cta2_text',
  'hero_cta2_link',
  'hero_place',
  'hero_place_note',
] as const;

/** These may be saved empty on purpose (to hide that part); the rest fall back to the default when empty. */
const EMPTY_OK = new Set<string>(['hero_line2', 'hero_line3', 'hero_live', 'hero_place', 'hero_place_note']);
/** A button link: a page of this site (/report) or an https address — nothing else. */
const LINK_KEYS = new Set<string>(['hero_cta1_link', 'hero_cta2_link']);
/** '1.0'–'1.6' only */
const cleanLh = (v: string) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 1 && n <= 1.6 ? String(Math.round(n * 100) / 100) : '1.2';
};
const cleanLink = (v: string) => (/^\/[^\s]*$/.test(v) || /^https:\/\/\S+$/i.test(v) ? v.slice(0, 300) : '');

const JSON_KEYS = ['hero_pills', 'emergency_numbers'] as const;

const g = globalThis as unknown as { __jkSettings?: Record<string, string> };

function demoStore(): Record<string, string> {
  if (!g.__jkSettings) g.__jkSettings = {};
  return g.__jkSettings;
}

function mergeSettings(raw: Record<string, string>): SiteSettings {
  const out: SiteSettings = { ...DEFAULT_SETTINGS, emergency_numbers: [...DEFAULT_SETTINGS.emergency_numbers], hero_pills: [...DEFAULT_SETTINGS.hero_pills] };
  for (const k of STRING_KEYS) {
    const v = raw[k];
    if (typeof v !== 'string') continue;
    if (v !== '' || EMPTY_OK.has(k)) out[k] = v;
  }
  try {
    const pills = raw.hero_pills ? JSON.parse(raw.hero_pills) : null;
    if (Array.isArray(pills) && pills.every((p) => typeof p === 'string') && pills.length > 0) {
      out.hero_pills = pills;
    }
  } catch {
    /* keep default */
  }
  try {
    const nums = raw.emergency_numbers ? JSON.parse(raw.emergency_numbers) : null;
    if (
      Array.isArray(nums) &&
      nums.length > 0 &&
      nums.every((n) => n && typeof n.name === 'string' && typeof n.number === 'string' && n.number !== '')
    ) {
      out.emergency_numbers = nums.map((n) => ({ name: n.name, number: n.number }));
    }
  } catch {
    /* keep default */
  }
  return out;
}

/** Read every settings row (Supabase first, demo store as fallback). Kept in memory for a few
 *  seconds per server instance — settings are read on most requests and change rarely. */
const RAW_TTL_MS = 15_000;
let rawCache: { at: number; raw: Record<string, string> } | null = null;
async function loadRaw(): Promise<Record<string, string>> {
  if (rawCache && Date.now() - rawCache.at < RAW_TTL_MS) return rawCache.raw;
  const raw = await loadRawFresh();
  rawCache = { at: Date.now(), raw };
  return raw;
}
async function loadRawFresh(): Promise<Record<string, string>> {
  const raw: Record<string, string> = {};
  const supa = getSupabase();
  if (supa) {
    try {
      const { data, error } = await supa.from('settings').select('key, value');
      if (!error && data) {
        for (const row of data as { key: string; value: string }[]) raw[row.key] = row.value;
      } else {
        throw new Error('settings read failed');
      }
    } catch {
      /* fall through to demo store */
    }
  }
  if (Object.keys(raw).length === 0) Object.assign(raw, demoStore());
  return raw;
}

export async function getSettings(): Promise<SiteSettings> {
  return mergeSettings(await loadRaw());
}

/** Upsert key/value rows (Supabase if reachable) and mirror them in the demo store. */
async function writeRows(rows: { key: string; value: string }[]): Promise<void> {
  const supa = getSupabase();
  if (supa) {
    try {
      const { error } = await supa.from('settings').upsert(rows, { onConflict: 'key' });
      if (error) throw error;
    } catch {
      /* fall through to demo store */
    }
  }
  const store = demoStore();
  for (const r of rows) store[r.key] = r.value;
  rawCache = null; // the next read sees the change at once on this instance
}

/** Hero ring turn time in whole seconds, 5–120 (default 30). */
function cleanOrbit(v: string): string {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? String(Math.min(120, Math.max(5, n))) : '30';
}

/** Admin write path. Only known keys are accepted; unknown keys are dropped. */
export async function updateSettings(patch: Record<string, unknown>): Promise<SiteSettings> {
  const rows: { key: string; value: string }[] = [];
  // a changed theme default / switch starts a new "revision": every browser then forgets its own
  // saved dark/light choice once and shows the new default (theme_rev is never taken from the client)
  const before = await getSettings();
  const norm = (k: string, v: unknown) => (k === 'theme_default' ? (v === 'light' || v === 'system' ? v : 'dark') : v === '0' ? '0' : '1');
  const themeChanged = (['theme_default', 'theme_switch'] as const).some((k) => typeof patch[k] === 'string' && norm(k, (patch[k] as string).trim()) !== before[k]);
  if (themeChanged) rows.push({ key: 'theme_rev', value: String(Date.now()) });
  for (const k of STRING_KEYS) {
    if (k === 'theme_rev') continue;
    if (typeof patch[k] !== 'string') continue;
    const v = (patch[k] as string).trim();
    rows.push({ key: k, value: LINK_KEYS.has(k) ? cleanLink(v) : k === 'heading_lh' ? cleanLh(v) : k === 'show_clock' || k === 'theme_switch' ? (v === '0' ? '0' : '1') : k === 'theme_default' ? (v === 'light' || v === 'system' ? v : 'dark') : k === 'orbit_seconds' ? cleanOrbit(v) : v.slice(0, 600) });
  }
  for (const k of JSON_KEYS) {
    if (patch[k] !== undefined) rows.push({ key: k, value: JSON.stringify(patch[k]) });
  }
  await writeRows(rows);
  return getSettings();
}

/* ---------------- Phase 31 — স্বাগত বার্তা (welcome popup) ---------------- */

export interface WelcomeConfig {
  enabled: boolean;
  /** Seconds a visitor must spend on the site before the popup appears. */
  seconds: number;
  title: string;
  message: string;
  button: string;
  /** https URL, or a compressed data:image URL when no file storage is set up. */
  image_url: string;
  /** After it was shown once in this browser: show again on every new page load? */
  repeat_enabled: boolean;
  /** …and after how many seconds on that load. */
  repeat_seconds: number;
  /** "সোশ্যাল মিডিয়ায় যুক্ত হোন" heading inside the popup ('' hides it). */
  social_title: string;
  /** Only platforms with a link are shown. */
  social_links: SocialLink[];
}

import { cleanSocialLinks, type SocialLink } from './social-links';
export { cleanSocialLinks, normalizeSocialUrl, SOCIAL_PLATFORMS, type SocialLink, type SocialPlatform } from './social-links';

export const DEFAULT_WELCOME: WelcomeConfig = {
  enabled: true,
  seconds: 20,
  title: 'ধন্যবাদ! 🙏',
  message:
    'জনতার কথায় আপনাকে স্বাগতম! সাইটটি ঘুরে দেখার জন্য ধন্যবাদ।\nআপনার এলাকার সমস্যা জানান, জরুরি খবর পান — সবাই মিলে এলাকাটাকে আরও নিরাপদ করি।',
  button: 'ঠিক আছে',
  image_url: '',
  repeat_enabled: true,
  repeat_seconds: 50,
  social_title: 'সোশ্যাল মিডিয়ায় যুক্ত হোন',
  social_links: [],
};

export const WELCOME_MIN_SECONDS = 3;
export const WELCOME_MAX_SECONDS = 600;
const WELCOME_IMAGE_MAX = 950_000;

/** An https URL or a (size-limited) base64 image — anything else is dropped. */
export function cleanWelcomeImage(v: unknown): string {
  if (typeof v !== 'string') return '';
  const t = v.trim();
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(t) && t.length <= WELCOME_IMAGE_MAX) return t;
  return /^https:\/\/\S+$/i.test(t) && t.length <= 2000 ? t : '';
}

function clampSeconds(v: unknown): number {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(WELCOME_MAX_SECONDS, Math.max(WELCOME_MIN_SECONDS, n)) : DEFAULT_WELCOME.seconds;
}

function mergeWelcome(raw: Record<string, string>): WelcomeConfig {
  const str = (k: string, fallback: string) => (typeof raw[k] === 'string' ? raw[k] : fallback);
  return {
    enabled: raw.welcome_enabled === undefined ? DEFAULT_WELCOME.enabled : raw.welcome_enabled === '1',
    seconds: raw.welcome_seconds === undefined ? DEFAULT_WELCOME.seconds : clampSeconds(raw.welcome_seconds),
    title: str('welcome_title', DEFAULT_WELCOME.title),
    message: str('welcome_message', DEFAULT_WELCOME.message),
    button: str('welcome_button', DEFAULT_WELCOME.button) || DEFAULT_WELCOME.button,
    image_url: cleanWelcomeImage(raw.welcome_image),
    repeat_enabled: raw.welcome_repeat_enabled === undefined ? DEFAULT_WELCOME.repeat_enabled : raw.welcome_repeat_enabled === '1',
    repeat_seconds: raw.welcome_repeat_seconds === undefined ? DEFAULT_WELCOME.repeat_seconds : clampSeconds(raw.welcome_repeat_seconds),
    social_title: str('welcome_social_title', DEFAULT_WELCOME.social_title),
    social_links: cleanSocialLinks(raw.welcome_social_links ?? '[]'),
  };
}

export async function getWelcome(): Promise<WelcomeConfig> {
  return mergeWelcome(await loadRaw());
}

/** Admin write path: validates every field; unknown keys are ignored. */
export async function updateWelcome(patch: Record<string, unknown>): Promise<WelcomeConfig> {
  const rows: { key: string; value: string }[] = [];
  if (typeof patch.enabled === 'boolean') rows.push({ key: 'welcome_enabled', value: patch.enabled ? '1' : '0' });
  if (patch.seconds !== undefined) rows.push({ key: 'welcome_seconds', value: String(clampSeconds(patch.seconds)) });
  if (typeof patch.title === 'string') rows.push({ key: 'welcome_title', value: patch.title.trim().slice(0, 120) });
  if (typeof patch.message === 'string') rows.push({ key: 'welcome_message', value: patch.message.trim().slice(0, 1000) });
  if (typeof patch.button === 'string') rows.push({ key: 'welcome_button', value: patch.button.trim().slice(0, 40) });
  if (patch.image_url !== undefined) rows.push({ key: 'welcome_image', value: cleanWelcomeImage(patch.image_url) });
  if (typeof patch.repeat_enabled === 'boolean') rows.push({ key: 'welcome_repeat_enabled', value: patch.repeat_enabled ? '1' : '0' });
  if (patch.repeat_seconds !== undefined) rows.push({ key: 'welcome_repeat_seconds', value: String(clampSeconds(patch.repeat_seconds)) });
  if (typeof patch.social_title === 'string') rows.push({ key: 'welcome_social_title', value: patch.social_title.trim().slice(0, 80) });
  if (patch.social_links !== undefined) rows.push({ key: 'welcome_social_links', value: JSON.stringify(cleanSocialLinks(patch.social_links)) });
  if (rows.length > 0) await writeRows(rows);
  return getWelcome();
}

/* ---------------- Phase 34 — new members need admin approval ---------------- */

export async function getMemberApprovalRequired(): Promise<boolean> {
  const raw = await loadRaw();
  return raw.member_approval_required === undefined ? true : raw.member_approval_required === '1';
}

export async function setMemberApprovalRequired(on: boolean): Promise<boolean> {
  await writeRows([{ key: 'member_approval_required', value: on ? '1' : '0' }]);
  return on;
}

/* ---------------- লোগো ও ফেভিকন (admin-editable brand images) ---------------- */

export type BrandKind = 'logo' | 'logo-dark' | 'favicon';
export const BRAND_KINDS: BrandKind[] = ['logo', 'logo-dark', 'favicon'];
const BRAND_KEY: Record<BrandKind, string> = { logo: 'brand_logo', 'logo-dark': 'brand_logo_dark', favicon: 'brand_favicon' };
const BRAND_MAX = 420_000; // characters of the data URL — small enough to keep the settings row light

/** An https URL, or a base64 png / jpeg / webp / svg / ico under the size cap; anything else is dropped. */
export function cleanBrandImage(v: unknown): string {
  if (typeof v !== 'string') return '';
  const t = v.trim();
  if (/^data:image\/(png|jpeg|webp|svg\+xml|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/=]+$/.test(t) && t.length <= BRAND_MAX) return t;
  return /^https:\/\/\S+$/i.test(t) && t.length <= 2000 ? t : '';
}

export async function getBrandImage(kind: BrandKind): Promise<string> {
  return cleanBrandImage((await loadRaw())[BRAND_KEY[kind]]);
}

/** Which slots hold a custom image (the admin form shows "ডিফল্ট" for the others). */
export async function getBrandStatus(): Promise<Record<BrandKind, boolean>> {
  const raw = await loadRaw();
  return {
    logo: !!cleanBrandImage(raw.brand_logo),
    'logo-dark': !!cleanBrandImage(raw.brand_logo_dark),
    favicon: !!cleanBrandImage(raw.brand_favicon),
  };
}

/** '' (or a bad value) puts the built-in image back. */
export async function setBrandImage(kind: BrandKind, value: unknown): Promise<void> {
  await writeRows([{ key: BRAND_KEY[kind], value: cleanBrandImage(value) }]);
}

/* ---------------- হোম সেকশন: order, visibility and headings ---------------- */

import { cleanHomeSections, type HomeSectionConfig } from './home-sections';

export async function getHomeSections(): Promise<HomeSectionConfig[]> {
  return cleanHomeSections((await loadRaw()).home_sections ?? null);
}

export async function setHomeSections(value: unknown): Promise<HomeSectionConfig[]> {
  const clean = cleanHomeSections(value);
  await writeRows([{ key: 'home_sections', value: JSON.stringify(clean) }]);
  return clean;
}

/* ---------------- হেডারের মেনু ---------------- */

import { cleanNav, packNav, storedNav, type NavItem } from './nav-menu';

export async function getNavMenu(): Promise<NavItem[]> {
  return storedNav((await loadRaw()).nav_menu ?? null);
}

export async function setNavMenu(value: unknown): Promise<NavItem[]> {
  const clean = cleanNav(value);
  await writeRows([{ key: 'nav_menu', value: packNav(clean) }]);
  return clean;
}

/* ---------------- ফুটারের লিংক ---------------- */

import { cleanFooter, type FooterColumn } from './footer-menu';

export async function getFooterMenu(): Promise<FooterColumn[]> {
  return cleanFooter((await loadRaw()).footer_menu ?? null);
}

export async function setFooterMenu(value: unknown): Promise<FooterColumn[]> {
  const clean = cleanFooter(value);
  await writeRows([{ key: 'footer_menu', value: JSON.stringify(clean) }]);
  return clean;
}

/* ---------------- এগ্রো হাবের অতিরিক্ত অপশন ---------------- */

import { cleanHubOptions, type HubOption } from './agro-hub-extra';

export async function getAgroHubExtra(): Promise<HubOption[]> {
  return cleanHubOptions((await loadRaw()).agro_hub_extra ?? null);
}

export async function setAgroHubExtra(value: unknown): Promise<HubOption[]> {
  const clean = cleanHubOptions(value);
  await writeRows([{ key: 'agro_hub_extra', value: JSON.stringify(clean) }]);
  return clean;
}

/* ---------------- টেস্টের খরচ / ফার্মেসি তালিকার সংশোধন ---------------- */

import { cleanOverrides, cleanPatch, type HealthOverrides, type Ov, type OvKind } from './health-overrides';

export async function getHealthOverrides(): Promise<HealthOverrides> {
  return cleanOverrides((await loadRaw()).health_overrides ?? null);
}

/** Merge `patch` into one row's override (null → remove it, back to the published data). */
export async function patchHealthOverride(kind: OvKind, id: number, patch: Ov | null): Promise<HealthOverrides> {
  const cur = cleanOverrides((await loadRawFresh()).health_overrides ?? null);
  if (patch === null) delete cur[kind][String(id)];
  else cur[kind][String(id)] = { ...cur[kind][String(id)], ...cleanPatch(kind, patch) };
  await writeRows([{ key: 'health_overrides', value: JSON.stringify(cur) }]);
  rawCache = null;
  return cur;
}
