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

/** The menu as it was before it became editable. */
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
  item('চাকরির বাজার', '/jobs', 'more'),
  item('এগ্রো বিজনেস হাব', '/agro', 'more'),
  item('ভ্রমণ গাইড', '/travel', 'more'),
  item('সোশ্যাল লাইভ', '/social', 'more'),
  item('ম্যাপ', '/map', 'more', { phone: false }),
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
