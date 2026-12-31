/**
 * Header menu, edited in admin → মেনু (settings row `nav_menu`).
 * One ordered list; each item says where it shows:
 *  - place 'main' = the top bar on wide screens, 'more' = inside ☰ মেনু
 *  - tablet = also in the short header row on tablets
 *  - phone  = in the phone ☰ menu (off for links already in the bottom bar)
 */

export interface NavItem {
  id: string;
  label: string;
  /** a page of the site (/bazar) or an https link */
  href: string;
  place: 'main' | 'more';
  tablet: boolean;
  phone: boolean;
  visible: boolean;
}

export const MAX_NAV = 40;

const item = (label: string, href: string, place: 'main' | 'more', o: Partial<NavItem> = {}): NavItem => ({
  id: href.replace(/[^a-z0-9]/gi, '') || 'home',
  label,
  href,
  place,
  tablet: false,
  phone: true,
  visible: true,
  ...o,
});

/** The built-in menu. */
export const DEFAULT_NAV: NavItem[] = [
  item('হোম', '/', 'main'),
  item('রিপোর্ট', '/reports', 'main', { tablet: true }),
  item('রোড', '/roads', 'main'),
  item('রক্তদাতা', '/blood', 'main', { phone: false }),
  item('স্বাস্থ্য', '/health', 'main', { tablet: true }),
  item('বাজারদর', '/bazar', 'main', { tablet: true }),
  item('জরিপ', '/surveys', 'main'),
  item('SOS', '/sos', 'main', { phone: false }),
  item('আবহাওয়া', '/weather', 'more'),
  item('সরকারি সেবার গাইড', '/guide', 'more'),
  item('হারানো-প্রাপ্তি', '/lost-found', 'more'),
  item('বাসা ভাড়া ও টিউশন', '/rent', 'more'),
  item('চাকরির বাজার', '/jobs', 'more'),
  item('এগ্রো বিজনেস হাব', '/agro', 'more'),
  item('ভ্রমণ গাইড', '/travel', 'more'),
  item('সোশ্যাল লাইভ', '/social', 'more'),
  item('ম্যাপ', '/map', 'more'),
  item('পরিবার', '/family', 'more'),
  item('আমার এলাকার মানুষ', '/amar-elaka', 'more'),
  item('প্রমাণ লকার', '/locker', 'more'),
];

export const cleanNavHref = (v: unknown): string => {
  const t = typeof v === 'string' ? v.trim() : '';
  return /^\/[^\s]*$/.test(t) && !t.startsWith('//') ? t.slice(0, 200) : /^https:\/\/\S+$/i.test(t) ? t.slice(0, 300) : '';
};

/** Any stored value → a clean list (or the default when nothing valid is stored). */
export function cleanNav(raw: unknown): NavItem[] {
  let list: unknown = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch {
      list = null;
    }
  }
  if (!Array.isArray(list)) return DEFAULT_NAV.map((x) => ({ ...x }));
  const out: NavItem[] = [];
  const ids = new Set<string>();
  for (const it of list.slice(0, MAX_NAV)) {
    const o = (it ?? {}) as Record<string, unknown>;
    const label = typeof o.label === 'string' ? o.label.trim().slice(0, 40) : '';
    const href = cleanNavHref(o.href);
    if (!label || !href) continue;
    let id = typeof o.id === 'string' && /^[a-z0-9-]{1,40}$/i.test(o.id) ? o.id : Math.random().toString(36).slice(2, 10);
    while (ids.has(id)) id += 'x';
    ids.add(id);
    out.push({
      id,
      label,
      href,
      place: o.place === 'more' ? 'more' : 'main',
      tablet: o.tablet === true,
      phone: o.phone !== false,
      visible: o.visible !== false,
    });
  }
  return out.length ? out : DEFAULT_NAV.map((x) => ({ ...x }));
}

/**
 * Pages that came after a menu was saved are added to it once, where the built-in menu has them.
 * A menu saved since then is kept as { v, items } and left exactly as the admin made it.
 */
export const NAV_V = 2;
const SINCE: Record<number, string[]> = { 2: ['/map', '/weather', '/guide', '/lost-found', '/rent'] };
export function storedNav(raw: unknown): NavItem[] {
  let d: unknown = raw;
  if (typeof raw === 'string') {
    try {
      d = JSON.parse(raw);
    } catch {
      d = null;
    }
  }
  const o = d as { v?: unknown; items?: unknown } | null;
  const v = !Array.isArray(d) && Array.isArray(o?.items) ? Number(o?.v) || 1 : 1;
  const list = cleanNav(Array.isArray(d) ? d : o?.items);
  if (d == null || v >= NAV_V) return list;
  for (const [since, hrefs] of Object.entries(SINCE)) {
    if (v >= Number(since)) continue;
    for (const href of hrefs) {
      const at = list.findIndex((x) => x.href === href);
      if (at >= 0) list[at] = { ...list[at], phone: true };
      else if (list.length < MAX_NAV) list.push({ ...DEFAULT_NAV.find((x) => x.href === href)! });
    }
  }
  return list;
}
export const packNav = (list: NavItem[]) => JSON.stringify({ v: NAV_V, items: list });
