/**
 * Shared (client-safe) config for the three area-based listing sections:
 * চাকরির বাজার (job), এগ্রো বিজনেস হাব (agro) and ভ্রমণ গাইড (travel).
 * One table (`listings`, schema-v32) holds all three; `kind` tells them apart.
 */

export type ListingKind = 'job' | 'agro' | 'travel' | 'coop' | 'agrosvc' | 'tour' | 'lost' | 'rent' | 'tuition';
export type ListingStatus = 'pending' | 'approved' | 'rejected';
export const LISTING_KINDS: ListingKind[] = ['job', 'agro', 'travel', 'coop', 'agrosvc', 'tour', 'lost', 'rent', 'tuition'];

export interface ExtraField {
  key: string;
  label: string;
  placeholder?: string;
  /** number fields are stored as numbers */
  type?: 'text' | 'number' | 'select' | 'url';
  options?: string[];
  /** show on the card (not just the detail view) */
  onCard?: boolean;
}

export interface KindConfig {
  kind: ListingKind;
  path: string;
  title: string;
  emoji: string;
  /** short line under the page title */
  subtitle: string;
  /** deepest area level a listing can be tagged with */
  depth: 'upazila' | 'union';
  categories: { key: string; emoji: string }[];
  extra: ExtraField[];
  /** label of the date field (stored in expires_at); null = no date */
  dateLabel: string | null;
  titleLabel: string;
  titlePlaceholder: string;
  bodyLabel: string;
  linkLabel: string;
  /** button on the card when `link` is set */
  linkCta: string;
  /** who may submit: members (approved by admin) or admin only */
  memberCanPost: boolean;
  postCta: string;
  emptyText: string;
  /** gradient for cards without a photo */
  tone: string;
  /** what the poster presses when it is over ("মিলেছে"); its presence turns the finished state on */
  done?: { cta: string; label: string; undo: string };
  /** said on the page, in the detail view and in the post form */
  warn?: { title: string; text: string };
  /** placeholder of the search box */
  search?: string;
  /** contact is the site's own chat: no link field in the form */
  chatOnly?: boolean;
}

/** Sections whose posts end: found, rented, tutor hired. `extra.done` = the day it ended. */
export const isDone = (l: Pick<Listing, 'extra'>) => !!l.extra?.done;

export const KINDS: Record<ListingKind, KindConfig> = {
  job: {
    kind: 'job',
    path: '/jobs',
    title: 'চাকরির বাজার',
    emoji: '💼',
    subtitle: 'বিভাগ, জেলা আর উপজেলা ধরে এলাকার চাকরির খবর — আবেদনের শেষ তারিখসহ।',
    depth: 'upazila',
    categories: [
      { key: 'সরকারি', emoji: '🏛️' },
      { key: 'বেসরকারি', emoji: '🏢' },
      { key: 'এনজিও', emoji: '🤝' },
      { key: 'শিক্ষকতা', emoji: '📚' },
      { key: 'স্বাস্থ্য', emoji: '🩺' },
      { key: 'কারখানা ও গার্মেন্টস', emoji: '🏭' },
      { key: 'ড্রাইভিং ও পরিবহন', emoji: '🚚' },
      { key: 'দোকান ও বিক্রয়', emoji: '🛍️' },
      { key: 'আইটি ও অফিস', emoji: '💻' },
      { key: 'খণ্ডকালীন', emoji: '⏱️' },
      { key: 'অন্যান্য', emoji: '📌' },
    ],
    extra: [
      { key: 'org', label: 'প্রতিষ্ঠান', placeholder: 'যেমন: অমুক স্কুল / কোম্পানি', onCard: true },
      { key: 'job_type', label: 'ধরন', type: 'select', options: ['ফুলটাইম', 'পার্টটাইম', 'চুক্তিভিত্তিক', 'ইন্টার্নশিপ', 'দৈনিক মজুরি'], onCard: true },
      { key: 'salary', label: 'বেতন', placeholder: 'যেমন: ১৫,০০০–২০,০০০ ৳ / আলোচনা সাপেক্ষে', onCard: true },
      { key: 'vacancies', label: 'পদ সংখ্যা', type: 'number', placeholder: '১' },
      { key: 'education', label: 'শিক্ষাগত যোগ্যতা', placeholder: 'যেমন: এইচএসসি পাশ' },
      { key: 'experience', label: 'অভিজ্ঞতা', placeholder: 'যেমন: ২ বছর / লাগবে না' },
    ],
    dateLabel: 'আবেদনের শেষ তারিখ',
    titleLabel: 'পদের নাম',
    titlePlaceholder: 'যেমন: সহকারী শিক্ষক (গণিত)',
    bodyLabel: 'কাজের বিবরণ ও আবেদনের নিয়ম',
    linkLabel: 'আবেদনের লিংক (https://…)',
    linkCta: 'আবেদন করুন',
    memberCanPost: true,
    postCta: '＋ চাকরির খবর দিন',
    emptyText: 'এই এলাকায় এখন কোনো চাকরির খবর নেই।',
    tone: 'from-sky-500 to-indigo-600',
  },
  agro: {
    kind: 'agro',
    path: '/agro',
    title: 'এগ্রো বিজনেস হাব',
    emoji: '🌾',
    subtitle: 'কৃষকের ফসল বিক্রি, কেনার চাহিদা, বীজ-সার, যন্ত্র ভাড়া আর পরামর্শ — ইউনিয়ন পর্যন্ত।',
    depth: 'union',
    categories: [
      { key: 'ফসল বিক্রি', emoji: '🌾' },
      { key: 'কিনতে চাই', emoji: '🛒' },
      { key: 'গবাদিপশু ও পোলট্রি', emoji: '🐄' },
      { key: 'মাছ চাষ', emoji: '🐟' },
      { key: 'বীজ ও চারা', emoji: '🌱' },
      { key: 'সার ও কীটনাশক', emoji: '🧪' },
      { key: 'কৃষি যন্ত্র ভাড়া', emoji: '🚜' },
      { key: 'গুদাম ও কোল্ড স্টোরেজ', emoji: '🏚️' },
      { key: 'কৃষি শ্রমিক', emoji: '👨‍🌾' },
      { key: 'পরামর্শ ও প্রশিক্ষণ', emoji: '🎓' },
    ],
    extra: [
      { key: 'product', label: 'পণ্য', placeholder: 'যেমন: আমন ধান / ফুলকপি / গাভী', onCard: true },
      { key: 'quantity', label: 'পরিমাণ', type: 'number', placeholder: '৫০' },
      { key: 'unit', label: 'একক', type: 'select', options: ['মণ', 'কেজি', 'টন', 'পিস', 'হালি', 'লিটার', 'শতাংশ', 'ঘণ্টা', 'দিন'] },
      { key: 'price', label: 'দাম (৳, প্রতি একক)', type: 'number', placeholder: '১২০০', onCard: true },
    ],
    dateLabel: 'কবে পর্যন্ত পাওয়া যাবে',
    titleLabel: 'শিরোনাম',
    titlePlaceholder: 'যেমন: ৫০ মণ আমন ধান বিক্রি হবে',
    bodyLabel: 'বিস্তারিত (মান, কোথায় দেখা যাবে, শর্ত)',
    linkLabel: 'যোগাযোগের লিংক (ফেসবুক পেজ ইত্যাদি, https://…)',
    linkCta: 'যোগাযোগ',
    memberCanPost: true,
    postCta: '＋ বিজ্ঞাপন দিন',
    emptyText: 'এই এলাকায় এখন কোনো বিজ্ঞাপন নেই।',
    tone: 'from-emerald-500 to-lime-600',
  },
  travel: {
    kind: 'travel',
    path: '/travel',
    title: 'ভ্রমণ গাইড',
    emoji: '🧭',
    subtitle: 'এলাকার দর্শনীয় স্থান — কোন উপজেলার কোন ইউনিয়নে, কীভাবে যাবেন, কখন যাবেন, কী দেখবেন।',
    depth: 'union',
    categories: [
      { key: 'প্রাকৃতিক', emoji: '🌳' },
      { key: 'নদী ও হাওর', emoji: '🛶' },
      { key: 'ঐতিহাসিক', emoji: '🏰' },
      { key: 'ধর্মীয়', emoji: '🕌' },
      { key: 'জাদুঘর ও শিক্ষা', emoji: '🏛️' },
      { key: 'পার্ক ও বিনোদন', emoji: '🎡' },
      { key: 'খাবার ও বাজার', emoji: '🍲' },
    ],
    extra: [
      { key: 'best_time', label: 'যাওয়ার ভালো সময়', placeholder: 'যেমন: অক্টোবর–মার্চ, বিকেল' },
      { key: 'how_to_go', label: 'কীভাবে যাবেন', placeholder: 'যেমন: শহর থেকে অটোতে ২০ মিনিট' },
      { key: 'entry', label: 'প্রবেশ / খরচ', placeholder: 'যেমন: বিনামূল্যে' },
      { key: 'hours', label: 'খোলা থাকে', placeholder: 'যেমন: সকাল ৮টা – সন্ধ্যা ৬টা' },
      { key: 'see', label: 'কী কী দেখবেন', placeholder: 'যেমন: পুরনো ভবন, নদীর ঘাট, জাদুঘর' },
      { key: 'stay_food', label: 'থাকা ও খাওয়া', placeholder: 'যেমন: কাছেই হোটেল ও রেস্তোরাঁ আছে' },
      { key: 'tips', label: 'সতর্কতা / পরামর্শ', placeholder: 'যেমন: বর্ষায় রাস্তা পিচ্ছিল থাকে' },
      { key: 'map', label: 'ম্যাপ লিংক (https://…)', placeholder: 'https://maps.google.com/…', type: 'url' },
    ],
    dateLabel: null,
    titleLabel: 'স্থানের নাম',
    titlePlaceholder: 'যেমন: শশী লজ',
    bodyLabel: 'স্থানটির পরিচয়',
    linkLabel: 'আরও জানার লিংক (https://…)',
    linkCta: 'আরও জানুন',
    memberCanPost: true,
    postCta: '＋ জায়গার খবর দিন',
    emptyText: 'এই এলাকার কোনো দর্শনীয় স্থান এখনো যোগ হয়নি।',
    tone: 'from-orange-500 to-rose-600',
  },
  tour: {
    kind: 'tour',
    path: '/travel/tours',
    title: 'ট্যুর সেবা',
    emoji: '🚌',
    subtitle: 'ট্যুর অপারেটর, ট্রাভেল এজেন্ট, ট্যুর গাইড, গাড়ি ও হোটেল — রেটিং, সোশ্যাল পেজ আর গুগল রিভিউসহ।',
    depth: 'union',
    categories: [
      { key: 'ট্যুর অপারেটর', emoji: '🚌' },
      { key: 'ট্রাভেল এজেন্ট (টিকেট/ভিসা)', emoji: '✈️' },
      { key: 'ট্যুর গাইড', emoji: '🧭' },
      { key: 'গাড়ি ও বাস ভাড়া', emoji: '🚐' },
      { key: 'হোটেল ও রিসোর্ট', emoji: '🏨' },
      { key: 'নৌভ্রমণ', emoji: '⛴️' },
    ],
    extra: [
      { key: 'services', label: 'কী কী সেবা দেয়', placeholder: 'যেমন: দেশ-বিদেশ ট্যুর প্যাকেজ, বিমান টিকেট, হোটেল বুকিং', onCard: true },
      { key: 'address', label: 'ঠিকানা (অফিস)', placeholder: 'যেমন: ব্রাহ্মপুত্র রোড, ময়মনসিংহ' },
      { key: 'facebook', label: 'ফেসবুক পেজ (https://…)', placeholder: 'https://facebook.com/…', type: 'url' },
      { key: 'instagram', label: 'ইনস্টাগ্রাম (https://…)', placeholder: 'https://instagram.com/…', type: 'url' },
      { key: 'youtube', label: 'ইউটিউব চ্যানেল (https://…)', placeholder: 'https://youtube.com/@…', type: 'url' },
      { key: 'website', label: 'ওয়েবসাইট (https://…)', placeholder: 'https://…', type: 'url' },
      { key: 'google_link', label: 'গুগল রিভিউ/ম্যাপ পেজের লিংক (https://…)', placeholder: 'https://g.page/… বা https://maps.app.goo.gl/…', type: 'url' },
      { key: 'google_rating', label: 'গুগলে রেটিং (১–৫, গুগল পেজ দেখে লিখুন)', type: 'number', placeholder: '৪.৫' },
      { key: 'google_count', label: 'গুগলে রিভিউ সংখ্যা', type: 'number', placeholder: '১২০' },
    ],
    dateLabel: null,
    titleLabel: 'প্রতিষ্ঠানের নাম',
    titlePlaceholder: 'যেমন: সাগরিকা ট্রাভেলস',
    bodyLabel: 'পরিচিতি (কী সেবা, কত বছরের অভিজ্ঞতা, কোথায় কোথায় ট্যুর করান)',
    linkLabel: 'যোগাযোগের লিংক (https://…)',
    linkCta: 'যোগাযোগ করুন',
    memberCanPost: false,
    postCta: '',
    emptyText: 'এই এলাকার ট্যুর সেবার তালিকা এখনো যোগ হয়নি।',
    tone: 'from-sky-500 to-indigo-600',
  },
  lost: {
    kind: 'lost',
    path: '/lost-found',
    title: 'হারানো-প্রাপ্তি',
    emoji: '🔎',
    subtitle: 'কিছু হারালে জানান, কুড়িয়ে পেলেও জানান। এলাকার মানুষ মিলিয়ে দেবে।',
    depth: 'union',
    categories: [
      { key: 'মানুষ', emoji: '🧒' },
      { key: 'কাগজপত্র', emoji: '📄' },
      { key: 'জিনিস', emoji: '👜' },
    ],
    extra: [
      { key: 'side', label: 'কী হয়েছে', type: 'select', options: ['হারিয়েছে', 'পাওয়া গেছে'], onCard: true },
      { key: 'place', label: 'কোথায়', placeholder: 'যেমন: টাউন হল মোড়, বাসে', onCard: true },
      { key: 'when', label: 'কবে, কখন', placeholder: 'যেমন: ২৯ ডিসেম্বর, বিকেল ৪টা', onCard: true },
      { key: 'mark', label: 'চেনার চিহ্ন', placeholder: 'যেমন: নীল কভার, কোণে ফাটা' },
    ],
    dateLabel: null,
    titleLabel: 'কী হারিয়েছে বা পেয়েছেন',
    titlePlaceholder: 'যেমন: কালো মানিব্যাগ, ভেতরে কাগজপত্র',
    bodyLabel: 'আর যা জানা দরকার',
    linkLabel: '',
    linkCta: 'বার্তা পাঠান',
    memberCanPost: true,
    postCta: '＋ খবর দিন',
    emptyText: 'এই এলাকায় এখন কোনো হারানো-প্রাপ্তির খবর নেই।',
    tone: 'from-amber-500 to-orange-600',
    done: { cta: 'মিলেছে, জানিয়ে দিন', label: 'মিলেছে', undo: 'এখনো মেলেনি' },
    warn: { title: 'এনআইডি বা কার্ডের পুরো নম্বর দেবেন না', text: 'কাগজের ছবি দিলে নম্বর, ছবি আর ঠিকানা ঢেকে তুলুন। কিছু পেলে একটা চিহ্ন গোপন রাখুন, যিনি চাইবেন তাঁর কাছে সেটা জেনে তবে ফেরত দিন। কেউ নিখোঁজ হলে সাথে সাথে থানায় জিডি করুন, ৯৯৯ নম্বরে জানান।' },
    search: 'কী খুঁজছেন লিখুন',
    chatOnly: true,
  },
  rent: {
    kind: 'rent',
    path: '/rent',
    title: 'বাসা ভাড়া',
    emoji: '🏠',
    subtitle: 'এলাকার বাসা, মেস, সাবলেট আর দোকান। মালিকের সাথে সাইটেই কথা বলুন।',
    depth: 'union',
    categories: [
      { key: 'ফ্যামিলি বাসা', emoji: '🏠' },
      { key: 'মেস ও সিট', emoji: '🛏️' },
      { key: 'সাবলেট ও রুম', emoji: '🚪' },
      { key: 'দোকান ও অফিস', emoji: '🏪' },
      { key: 'ভাড়া চাই', emoji: '🙋' },
    ],
    extra: [
      { key: 'price', label: 'মাসে ভাড়া (৳)', type: 'number', placeholder: '৮০০০', onCard: true },
      { key: 'rooms', label: 'কয় রুম / কয় সিট', placeholder: 'যেমন: ২ বেড, ১ বাথ', onCard: true },
      { key: 'forwhom', label: 'কার জন্য', type: 'select', options: ['ফ্যামিলি', 'ছাত্র', 'ছাত্রী', 'চাকরিজীবী পুরুষ', 'চাকরিজীবী নারী', 'সবাই'], onCard: true },
      { key: 'from', label: 'কবে থেকে', placeholder: 'যেমন: ফেব্রুয়ারি থেকে' },
      { key: 'place', label: 'কোথায়', placeholder: 'যেমন: কলেজ রোড, মসজিদের পাশে' },
      { key: 'bills', label: 'বিল', placeholder: 'যেমন: বিদ্যুৎ আলাদা, পানি ভাড়ার মধ্যে' },
    ],
    dateLabel: 'কত দিন দেখাবে',
    titleLabel: 'শিরোনাম',
    titlePlaceholder: 'যেমন: ২ রুমের বাসা ভাড়া হবে',
    bodyLabel: 'বিস্তারিত (তলা, গ্যাস, পানি, নিয়ম)',
    linkLabel: '',
    linkCta: 'মালিককে বার্তা পাঠান',
    memberCanPost: true,
    postCta: '＋ ভাড়ার খবর দিন',
    emptyText: 'এই এলাকায় এখন কোনো ভাড়ার খবর নেই।',
    tone: 'from-blue-500 to-indigo-600',
    done: { cta: 'ভাড়া হয়ে গেছে', label: 'ভাড়া হয়ে গেছে', undo: 'আবার খালি' },
    warn: { title: 'না দেখে অগ্রিম টাকা দেবেন না', text: 'বাসা নিজে দেখুন, মালিকের পরিচয় মিলিয়ে নিন, তারপর লিখিত রসিদ নিয়ে টাকা দিন। “বুকিং না দিলে চলে যাবে” বলে আগে টাকা চাইলে সাবধান।' },
    search: 'বাসা, মেস বা এলাকার নাম লিখুন',
    chatOnly: true,
  },
  tuition: {
    kind: 'tuition',
    path: '/tuition',
    title: 'টিউশন',
    emoji: '📚',
    subtitle: 'শিক্ষক খুঁজুন, বা কোন বিষয় পড়ান জানিয়ে ছাত্র খুঁজুন।',
    depth: 'union',
    categories: [
      { key: 'শিক্ষক চাই', emoji: '🙋' },
      { key: 'পড়াতে চাই', emoji: '👩‍🏫' },
    ],
    extra: [
      { key: 'class', label: 'কোন শ্রেণি', placeholder: 'যেমন: অষ্টম শ্রেণি', onCard: true },
      { key: 'subject', label: 'কী বিষয়', placeholder: 'যেমন: গণিত, ইংরেজি', onCard: true },
      { key: 'days', label: 'সপ্তাহে কয় দিন', placeholder: 'যেমন: ৩ দিন' },
      { key: 'price', label: 'মাসে বেতন (৳)', type: 'number', placeholder: '৩০০০', onCard: true },
      { key: 'where', label: 'কোথায় পড়ানো হবে', type: 'select', options: ['ছাত্রের বাসায়', 'শিক্ষকের বাসায়', 'অনলাইনে', 'আলোচনা করে'] },
      { key: 'teacher', label: 'শিক্ষক', type: 'select', options: ['যেকোনো', 'শিক্ষক (পুরুষ)', 'শিক্ষিকা (নারী)'] },
    ],
    dateLabel: 'কত দিন দেখাবে',
    titleLabel: 'শিরোনাম',
    titlePlaceholder: 'যেমন: অষ্টম শ্রেণির গণিতের শিক্ষক চাই',
    bodyLabel: 'বিস্তারিত (সময়, কোথায়, অভিজ্ঞতা)',
    linkLabel: '',
    linkCta: 'বার্তা পাঠান',
    memberCanPost: true,
    postCta: '＋ টিউশনের খবর দিন',
    emptyText: 'এই এলাকায় এখন কোনো টিউশনের খবর নেই।',
    tone: 'from-violet-500 to-fuchsia-600',
    done: { cta: 'টিউশন ঠিক হয়ে গেছে', label: 'ঠিক হয়ে গেছে', undo: 'আবার খুঁজছি' },
    warn: { title: 'আগে টাকা দেবেন না', text: 'টিউশন পাইয়ে দেওয়ার নামে আগাম টাকা চাইলে দেবেন না। প্রথম দিন অভিভাবকের সামনে কথা বলে নিন।' },
    search: 'শ্রেণি বা বিষয় লিখুন',
    chatOnly: true,
  },
  coop: {
    kind: 'coop',
    path: '/agro/coop',
    title: 'সমবায় ও যৌথ বিক্রি',
    emoji: '🤝',
    subtitle: 'একই ইউনিয়নের কৃষকরা মিলে বড় চালান — ভালো দাম, কম পরিবহন খরচ। গ্রুপ খুলুন বা যোগ দিন।',
    depth: 'union',
    categories: [
      { key: 'ধান-চাল', emoji: '🌾' },
      { key: 'পাট', emoji: '🧵' },
      { key: 'সবজি', emoji: '🥬' },
      { key: 'ফল', emoji: '🥭' },
      { key: 'মাছ', emoji: '🐟' },
      { key: 'দুধ ও ডিম', emoji: '🥛' },
      { key: 'গবাদিপশু', emoji: '🐄' },
      { key: 'অন্যান্য', emoji: '📦' },
    ],
    extra: [
      { key: 'product', label: 'পণ্য', placeholder: 'যেমন: বোরো ধান', onCard: true },
      { key: 'target', label: 'লক্ষ্য পরিমাণ (মোট)', type: 'number', placeholder: '৫০০', onCard: true },
      { key: 'unit', label: 'একক', type: 'select', options: ['মণ', 'কেজি', 'টন', 'পিস', 'লিটার', 'হালি'] },
      { key: 'price', label: 'প্রত্যাশিত দাম (৳, প্রতি একক)', type: 'number', placeholder: '১৩০০' },
    ],
    dateLabel: 'যোগ দেওয়ার শেষ তারিখ',
    titleLabel: 'গ্রুপের নাম',
    titlePlaceholder: 'যেমন: অষ্টধার ইউনিয়নের বোরো ধান — যৌথ বিক্রি',
    bodyLabel: 'কীভাবে বিক্রি হবে (মান, কোথায় জমা, কবে ট্রাক যাবে)',
    linkLabel: 'গ্রুপের লিংক (ফেসবুক/হোয়াটসঅ্যাপ গ্রুপ, https://…)',
    linkCta: 'গ্রুপে যান',
    memberCanPost: true,
    postCta: '＋ যৌথ বিক্রির গ্রুপ খুলুন',
    emptyText: 'এই এলাকায় এখনো কোনো যৌথ বিক্রির গ্রুপ নেই।',
    tone: 'from-teal-500 to-emerald-600',
  },
  agrosvc: {
    kind: 'agrosvc',
    path: '/agro/services',
    title: 'সরকারি কৃষি সেবা',
    emoji: '🏛️',
    subtitle: 'উপজেলা কৃষি অফিস, প্রাণিসম্পদ ও মৎস্য অফিস, কৃষি ঋণ, ভর্তুকি আর প্রশিক্ষণ — সরকারি প্রকাশিত তথ্য থেকে, উৎসের লিংকসহ।',
    depth: 'upazila',
    categories: [
      { key: 'উপজেলা কৃষি অফিস', emoji: '🌱' },
      { key: 'প্রাণিসম্পদ অফিস', emoji: '🐄' },
      { key: 'মৎস্য অফিস', emoji: '🐟' },
      { key: 'কৃষি ঋণ', emoji: '🏦' },
      { key: 'ভর্তুকি ও প্রণোদনা', emoji: '🎁' },
      { key: 'প্রশিক্ষণ', emoji: '🎓' },
      { key: 'বীজ, সেচ ও মাটি পরীক্ষা', emoji: '🧪' },
    ],
    extra: [
      { key: 'office', label: 'অফিস / প্রতিষ্ঠান', placeholder: 'যেমন: উপজেলা কৃষি অফিস, ভালুকা', onCard: true },
      { key: 'address', label: 'ঠিকানা', placeholder: 'যেমন: উপজেলা পরিষদ কমপ্লেক্স' },
      { key: 'hours', label: 'অফিস সময়', placeholder: 'যেমন: রবি–বৃহস্পতি, সকাল ৯টা–বিকেল ৫টা' },
      { key: 'source', label: 'তথ্যের উৎস (সরকারি ওয়েবসাইট/নোটিশ, https://…)', placeholder: 'https://…gov.bd/…' },
    ],
    dateLabel: 'শেষ তারিখ (আবেদন/কর্মসূচি থাকলে)',
    titleLabel: 'সেবার নাম',
    titlePlaceholder: 'যেমন: বোরো মৌসুমে বিনামূল্যে বীজ ও সার বিতরণ',
    bodyLabel: 'কী সেবা, কারা পাবেন, কীভাবে আবেদন',
    linkLabel: 'আবেদনের/বিস্তারিত লিংক (https://…)',
    linkCta: 'বিস্তারিত / আবেদন',
    memberCanPost: false,
    postCta: '',
    emptyText: 'এই এলাকার সরকারি কৃষি সেবার তথ্য এখনো যোগ হয়নি।',
    tone: 'from-blue-600 to-cyan-600',
  },
};

export interface Listing {
  id: number;
  kind: ListingKind;
  status: ListingStatus;
  category: string;
  title: string;
  body: string;
  image: string | null;
  link: string | null;
  division_id: number | null;
  district_id: number | null;
  upazila_id: number | null;
  union_id: number | null;
  area_label: string;
  extra: Record<string, string | number>;
  member_id: number | null;
  by_admin: boolean;
  featured: boolean;
  expires_at: string | null;
  created_at: string;
  /** demo rows (no database) */
  sample?: boolean;
  /** agro / group-sale ads: the seller's rating, shown on the card */
  seller?: { avg: number | null; count: number; verified: boolean } | null;
  /** ট্যুর সেবা: members' average stars + count (Google's numbers sit in `extra`) */
  rating?: { avg: number | null; count: number } | null;
}

export interface ListingPage {
  rows: Listing[];
  /** pass back as `cursor` for the next page; null = no more */
  next: string | null;
  needs_sql?: boolean;
  is_demo?: boolean;
}

export const LISTING_PAGE = 24;
