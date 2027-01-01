/**
 * Footer link columns, edited in admin → মেনু (settings row `footer_menu`).
 */
import { cleanNavHref } from './nav-menu';

export interface FooterLink {
  label: string;
  href: string;
}
export interface FooterColumn {
  title: string;
  links: FooterLink[];
}

export const MAX_FOOTER_COLUMNS = 6;
export const MAX_FOOTER_LINKS = 20;

/** The footer as it was before it became editable. */
export const DEFAULT_FOOTER: FooterColumn[] = [
  {
    title: 'সেবাসমূহ',
    links: [
      { label: 'রিপোর্ট করুন', href: '/report' },
      { label: 'সব রিপোর্ট', href: '/reports' },
      { label: 'রোড ও মোড়ের অবস্থা', href: '/roads' },
      { label: 'রক্তদাতা খুঁজুন', href: '/blood' },
      { label: 'আবহাওয়া', href: '/weather' },
      { label: 'স্বাস্থ্য সেবা', href: '/health' },
      { label: 'সরকারি সেবার গাইড', href: '/guide' },
      { label: 'হারানো-প্রাপ্তি', href: '/lost-found' },
      { label: 'বাসা ভাড়া ও টিউশন', href: '/rent' },
      { label: 'আজকের বাজারদর', href: '/bazar' },
      { label: 'চাকরির বাজার', href: '/jobs' },
      { label: 'এগ্রো বিজনেস হাব', href: '/agro' },
      { label: 'সোশ্যাল মিডিয়া লাইভ', href: '/social' },
    ],
  },
  {
    title: 'নিরাপত্তা',
    links: [
      { label: 'জরুরি SOS', href: '/sos' },
      { label: 'জরুরি ঘোষণা', href: '/broadcasts' },
      { label: 'ভ্রমণ গাইড', href: '/travel' },
      { label: 'প্রমাণ লকার', href: '/locker' },
    ],
  },
  {
    title: 'সদস্য',
    links: [
      { label: 'আমার ড্যাশবোর্ড', href: '/dashboard' },
      { label: 'লগইন', href: '/signin' },
      { label: 'নিবন্ধন করুন', href: '/register' },
      { label: 'এলাকার জরিপ', href: '/surveys' },
      { label: 'আমার এলাকার মানুষ', href: '/amar-elaka' },
    ],
  },
];

export function cleanFooter(raw: unknown): FooterColumn[] {
  let list: unknown = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch {
      list = null;
    }
  }
  if (!Array.isArray(list)) return DEFAULT_FOOTER.map((c) => ({ ...c, links: [...c.links] }));
  const out: FooterColumn[] = [];
  for (const c of list.slice(0, MAX_FOOTER_COLUMNS)) {
    const o = (c ?? {}) as Record<string, unknown>;
    const title = typeof o.title === 'string' ? o.title.trim().slice(0, 40) : '';
    const links: FooterLink[] = [];
    for (const l of Array.isArray(o.links) ? o.links.slice(0, MAX_FOOTER_LINKS) : []) {
      const lo = (l ?? {}) as Record<string, unknown>;
      const label = typeof lo.label === 'string' ? lo.label.trim().slice(0, 50) : '';
      const href = cleanNavHref(lo.href);
      if (label && href) links.push({ label, href });
    }
    if (title || links.length) out.push({ title, links });
  }
  return out;
}
