/**
 * One list of what the site offers: the icon, colour, one-line purpose and the words people
 * type when they look for it. The names and order still come from admin → মেনু (lib/nav-menu.ts);
 * this file only dresses each link up and powers the search box.
 */
import { DEFAULT_NAV, type NavItem } from './nav-menu';
import { makeMatcher } from './search-match';

export type Tone = 'blue' | 'violet' | 'teal' | 'green' | 'amber' | 'red' | 'slate';
export type ServiceIcon =
  | 'report' | 'road' | 'blood' | 'health' | 'bazar' | 'poll' | 'sos' | 'job' | 'agro' | 'travel' | 'social' | 'map'
  | 'family' | 'people' | 'lock' | 'alert' | 'user' | 'weather' | 'doctor' | 'test' | 'pharmacy' | 'ambulance' | 'link' | 'bell' | 'shield' | 'guide' | 'lost' | 'rent';

export interface Service {
  href: string;
  label: string;
  hint: string;
  icon: ServiceIcon;
  tone: Tone;
}

type Meta = Omit<Service, 'label'> & { words: string };

const M: Meta[] = [
  { href: '/health', hint: 'হাসপাতাল, ডাক্তার, টেস্টের দাম', icon: 'health', tone: 'red', words: 'স্বাস্থ্য হাসপাতাল ক্লিনিক চিকিৎসা health hospital clinic medical' },
  { href: '/bazar', hint: 'আজ কোন জিনিসের কত দাম', icon: 'bazar', tone: 'green', words: 'বাজার দাম দর চাল ডাল তেল পেঁয়াজ মাছ ডিম সবজি bazar price market' },
  { href: '/roads', hint: 'জ্যাম, পানি, বন্ধ রাস্তা, বিদ্যুৎ', icon: 'road', tone: 'amber', words: 'রাস্তা রোড জ্যাম যানজট পানি বিদ্যুৎ মোড় road traffic jam' },
  { href: '/reports', hint: 'এলাকার সমস্যা আর সমাধান', icon: 'report', tone: 'blue', words: 'রিপোর্ট সমস্যা অভিযোগ ময়লা ড্রেন সমাধান report problem' },
  { href: '/jobs', hint: 'বেতন আর শেষ তারিখসহ', icon: 'job', tone: 'violet', words: 'চাকরি চাকুরি কাজ নিয়োগ বেতন job career' },
  { href: '/agro', hint: 'ফসল, যন্ত্র ভাড়া, পরামর্শ', icon: 'agro', tone: 'green', words: 'কৃষি এগ্রো ফসল ধান বীজ সার যন্ত্র গরু agro farm crop' },
  { href: '/travel', hint: 'দর্শনীয় স্থান আর যাতায়াত', icon: 'travel', tone: 'teal', words: 'ভ্রমণ ট্যুর বেড়ানো ঘোরা জায়গা travel tour' },
  { href: '/blood', hint: 'গ্রুপ মিলিয়ে দাতা খুঁজুন', icon: 'blood', tone: 'red', words: 'রক্ত রক্তদাতা দাতা blood donor' },
  { href: '/surveys', hint: 'এলাকার প্রশ্নে মত দিন', icon: 'poll', tone: 'violet', words: 'জরিপ ভোট মতামত survey vote poll' },
  { href: '/social', hint: 'গ্রুপ ও পেজের জরুরি পোস্ট', icon: 'social', tone: 'blue', words: 'সোশ্যাল ফেসবুক ট্রেন হারানো social facebook train' },
  { href: '/map', hint: 'কাছের হাসপাতাল, ফার্মেসি, আশ্রয়', icon: 'map', tone: 'teal', words: 'ম্যাপ মানচিত্র কাছে পথ ঠিকানা আশ্রয় map nearby' },
  { href: '/weather', hint: 'বৃষ্টি, তাপ আর সতর্কতা', icon: 'weather', tone: 'blue', words: 'আবহাওয়া বৃষ্টি ঝড় তাপমাত্রা weather rain' },
  { href: '/guide', hint: 'এনআইডি, জন্ম সনদ, পাসপোর্ট', icon: 'guide', tone: 'green', words: 'সরকারি সেবা গাইড এনআইডি জাতীয় পরিচয়পত্র ভোটার জন্ম নিবন্ধন সনদ পাসপোর্ট ফি কাগজ nid passport birth certificate government' },
  { href: '/lost-found', hint: 'মানুষ, কাগজ, জিনিস', icon: 'lost', tone: 'amber', words: 'হারানো হারিয়েছে প্রাপ্তি পাওয়া গেছে নিখোঁজ খোঁজ ফোন ব্যাগ lost found missing' },
  { href: '/rent', hint: 'বাসা, মেস, শিক্ষক খুঁজুন', icon: 'rent', tone: 'blue', words: 'বাসা ভাড়া মেস সাবলেট ফ্ল্যাট রুম টু-লেট টিউশন শিক্ষক rent house flat tolet to-let mess tuition' },
  { href: '/family', hint: 'পরিবারের সদস্যদের খবর', icon: 'family', tone: 'amber', words: 'পরিবার family' },
  { href: '/amar-elaka', hint: 'কে এলাকায়, কে বাইরে', icon: 'people', tone: 'teal', words: 'এলাকার মানুষ প্রতিবেশী সদস্য people' },
  { href: '/locker', hint: 'ছবি ও ভিডিও প্রমাণ রাখুন', icon: 'lock', tone: 'slate', words: 'প্রমাণ লকার ছবি ভিডিও locker evidence' },
  { href: '/sos', hint: 'এক চাপে সাহায্য চান', icon: 'sos', tone: 'red', words: 'জরুরি বিপদ সাহায্য পুলিশ ফায়ার sos emergency police' },
  { href: '/broadcasts', hint: 'এলাকার জরুরি ঘোষণা', icon: 'alert', tone: 'amber', words: 'সতর্কতা ঘোষণা বন্যা alert notice' },
  { href: '/report', hint: 'নতুন সমস্যা লিখে পাঠান', icon: 'report', tone: 'blue', words: 'রিপোর্ট করুন অভিযোগ জানান report' },
  { href: '/dashboard', hint: 'আপনার অ্যাকাউন্ট', icon: 'user', tone: 'slate', words: 'প্রোফাইল ড্যাশবোর্ড অ্যাকাউন্ট profile dashboard' },
  { href: '/notifications', hint: 'আপনার জন্য নতুন খবর', icon: 'bell', tone: 'blue', words: 'নোটিফিকেশন notification' },
];
const metaOf = (href: string) => M.find((m) => m.href === href.split(/[?#]/)[0].replace(/(.)\/$/, '$1'));

/** The admin's menu, in the admin's order, with icons. Hidden links stay hidden. */
export function servicesFrom(nav: NavItem[]): Service[] {
  const seen = new Set<string>(['/']);
  const out: Service[] = [];
  for (const n of nav) {
    if (!n.visible || seen.has(n.href)) continue;
    seen.add(n.href);
    const m = metaOf(n.href);
    out.push({ href: n.href, label: n.label, hint: m?.hint ?? '', icon: m?.icon ?? 'link', tone: m?.tone ?? 'slate' });
  }
  return out;
}

/** The most used first on the home page; anything the admin adds keeps its own place after them. */
const FIRST = ['/health', '/bazar', '/roads', '/reports', '/guide', '/map', '/jobs', '/rent', '/agro', '/travel', '/lost-found', '/surveys', '/blood'];
export function homeOrder(list: Service[]): Service[] {
  const rank = (s: Service) => {
    const i = FIRST.indexOf(s.href);
    return i < 0 ? FIRST.length : i;
  };
  return list.map((s, i) => ({ s, i })).sort((a, b) => rank(a.s) - rank(b.s) || a.i - b.i).map((x) => x.s);
}

/** Places a typed word can be looked up in. `q` lands in that page's own search box. */
const SEARCHABLE: (Omit<Service, 'hint'> & { needs: string; url: (q: string) => string })[] = [
  { href: '/health', needs: '/health', label: 'হাসপাতাল ও ক্লিনিকে', icon: 'health', tone: 'red', url: (q) => `/health?tab=hospitals&q=${q}` },
  { href: '/health?tab=doctors', needs: '/health', label: 'ডাক্তারদের তালিকায়', icon: 'doctor', tone: 'blue', url: (q) => `/health?tab=doctors&q=${q}` },
  { href: '/health?tab=tests', needs: '/health', label: 'টেস্টের দামে', icon: 'test', tone: 'violet', url: (q) => `/health?tab=tests&q=${q}` },
  { href: '/health?tab=pharmacy', needs: '/health', label: 'ফার্মেসিতে', icon: 'pharmacy', tone: 'green', url: (q) => `/health?tab=pharmacy&q=${q}` },
  { href: '/bazar', needs: '/bazar', label: 'বাজারদরে', icon: 'bazar', tone: 'green', url: (q) => `/bazar?q=${q}` },
  { href: '/jobs', needs: '/jobs', label: 'চাকরিতে', icon: 'job', tone: 'violet', url: (q) => `/jobs?q=${q}` },
  { href: '/rent', needs: '/rent', label: 'বাসা ভাড়ায়', icon: 'rent', tone: 'blue', url: (q) => `/rent?q=${q}` },
  { href: '/lost-found', needs: '/lost-found', label: 'হারানো-প্রাপ্তিতে', icon: 'lost', tone: 'amber', url: (q) => `/lost-found?q=${q}` },
  { href: '/agro', needs: '/agro', label: 'কৃষির বিজ্ঞাপনে', icon: 'agro', tone: 'green', url: (q) => `/agro?q=${q}` },
  { href: '/travel', needs: '/travel', label: 'ভ্রমণের জায়গায়', icon: 'travel', tone: 'teal', url: (q) => `/travel?q=${q}` },
  { href: '/reports', needs: '/reports', label: 'রিপোর্টে', icon: 'report', tone: 'blue', url: (q) => `/reports?q=${q}` },
];

/** Everyday goods: "আলু" typed on the home page means its price, not a hospital of that name. */
const GOODS = 'চাল ডাল তেল পেঁয়াজ পেয়াজ আলু ডিম চিনি লবণ আটা ময়দা মাছ মাংস মুরগি গরু ইলিশ রুই দুধ রসুন আদা মরিচ টমেটো বেগুন সবজি জিরা হলুদ ধান গম পাট ভুট্টা rice dal oil onion potato egg sugar salt fish chicken beef milk garlic ginger chili alu dim chal tel peyaj'.split(' ');

/** Shortcuts inside a section that people ask for by name. */
const DEEP: (Service & { needs: string; words: string })[] = [
  { href: '/health?tab=doctors', needs: '/health', label: 'ডাক্তারের চেম্বার', hint: 'কে কোথায়, কখন বসেন', icon: 'doctor', tone: 'blue', words: 'ডাক্তার চেম্বার বিশেষজ্ঞ doctor daktar' },
  { href: '/health?tab=tests', needs: '/health', label: 'টেস্টের খরচ', hint: 'কোন সেন্টারে কত', icon: 'test', tone: 'violet', words: 'টেস্ট পরীক্ষা ডায়াগনস্টিক রক্ত পরীক্ষা এক্সরে test diagnostic' },
  { href: '/health?tab=pharmacy', needs: '/health', label: 'ফার্মেসি', hint: 'কাছের ওষুধের দোকান', icon: 'pharmacy', tone: 'green', words: 'ফার্মেসি ওষুধ ঔষধ pharmacy medicine' },
  { href: '/health?tab=ambulance', needs: '/health', label: 'অ্যাম্বুলেন্স', hint: 'এক চাপে কল', icon: 'ambulance', tone: 'red', words: 'অ্যাম্বুলেন্স এম্বুলেন্স ambulance' },
  { href: '/guide/nid', needs: '/guide', label: 'এনআইডি করা বা সংশোধন', hint: 'ধাপ আর কাগজপত্র', icon: 'guide', tone: 'green', words: 'এনআইডি জাতীয় পরিচয়পত্র ভোটার আইডি কার্ড nid voter id' },
  { href: '/guide/birth', needs: '/guide', label: 'জন্ম নিবন্ধন', hint: 'ফি, কাগজ, কোথায় যাবেন', icon: 'guide', tone: 'green', words: 'জন্ম নিবন্ধন জন্ম সনদ birth certificate' },
  { href: '/guide/passport', needs: '/guide', label: 'পাসপোর্ট', hint: 'ফি হিসাব আর ধাপ', icon: 'guide', tone: 'green', words: 'পাসপোর্ট passport' },
  { href: '/tuition', needs: '/rent', label: 'টিউশন', hint: 'শিক্ষক বা ছাত্র খুঁজুন', icon: 'rent', tone: 'blue', words: 'টিউশন টিউশনি শিক্ষক গৃহশিক্ষক পড়াতে tuition tutor' },
  { href: '/agro/machines', needs: '/agro', label: 'কৃষি যন্ত্র ভাড়া', hint: 'ট্রাক্টর, টিলার, হারভেস্টার', icon: 'agro', tone: 'green', words: 'ট্রাক্টর টিলার যন্ত্র ভাড়া tractor' },
  { href: '/agro/qa', needs: '/agro', label: 'কৃষি পরামর্শ', hint: 'রোগ আর পোকার প্রশ্ন', icon: 'agro', tone: 'green', words: 'পোকা রোগ সার পরামর্শ' },
  { href: '/travel/tours', needs: '/travel', label: 'ট্যুর সেবা', hint: 'গাড়ি, গাইড, প্যাকেজ', icon: 'travel', tone: 'teal', words: 'ট্যুর গাইড গাড়ি প্যাকেজ tour' },
];

export interface Hits {
  services: Service[];
  lookups: { href: string; label: string; icon: ServiceIcon; tone: Tone }[];
}
export function searchServices(q: string, nav: NavItem[] = DEFAULT_NAV): Hits {
  const t = q.trim();
  if (!t) return { services: [], lookups: [] };
  const list = servicesFrom(nav);
  const on = new Set(list.map((s) => s.href));
  const match = makeMatcher(t);
  const services = [
    ...DEEP.filter((d) => on.has(d.needs) && match([d.label, d.words])),
    ...list.filter((s) => match([s.label, metaOf(s.href)?.words])),
  ].slice(0, 5);
  const e = encodeURIComponent(t.slice(0, 60));
  const words = t.toLowerCase().normalize('NFC').split(/[\s,।]+/);
  const goods = GOODS.some((g) => words.includes(g.normalize('NFC')));
  const at = SEARCHABLE.filter((x) => on.has(x.needs));
  const order = goods ? [...at.filter((x) => x.needs === '/bazar'), ...at.filter((x) => x.needs === '/agro'), ...at.filter((x) => x.needs !== '/bazar' && x.needs !== '/agro')] : at;
  return { services, lookups: order.map((x) => ({ href: x.url(e), label: x.label, icon: x.icon, tone: x.tone })) };
}
