import type { Place } from './data';

/**
 * Facts for the travel tools that change with time or need a source next to them:
 * travel notices, festivals, trails, train and air fares. Edit here; the page follows.
 */
export interface Src {
  t: string;
  url: string;
}

/* ------------------------------ travel notices ------------------------------ */

/** closed = never suggested or planned; info = shown on the book only. Remove an entry when the notice is lifted. */
export interface Notice {
  level: 'closed' | 'warn' | 'info';
  text: string;
  src: Src;
}
const BANDARBAN: Notice = {
  level: 'closed',
  text: '১৯ ডিসেম্বর ২০২৬ থেকে বান্দরবানের রুমা, থানচি আর রোয়াংছড়িতে পর্যটক যাওয়া বন্ধ, পরের নির্দেশ না আসা পর্যন্ত। যাওয়ার আগে জেলা প্রশাসনের কাছে জেনে নিন।',
  src: { t: 'যুগান্তর, ১৯ ডিসেম্বর ২০২৬', url: 'https://www.jugantor.com/country-news/1201146' },
};
export const NOTICE: Record<string, Notice> = {
  'boga-lake': BANDARBAN,
  keokradong: BANDARBAN,
  nafakhum: BANDARBAN,
  nilgiri: {
    level: 'warn',
    text: '১০ ডিসেম্বর ২০২৬ থেকে চিম্বুক হয়ে থানচির পথের পর্যটনকেন্দ্রে যেতে নিরুৎসাহিত করছে প্রশাসন। বের হওয়ার আগে পথ খোলা কি না জেনে নিন।',
    src: { t: 'অর্থসূচক, ১১ ডিসেম্বর ২০২৬', url: 'https://www.arthosuchak.com/archives/987414/%E0%A6%AC%E0%A6%BE%E0%A6%A8%E0%A7%8D%E0%A6%A6%E0%A6%B0%E0%A6%AC%E0%A6%BE%E0%A6%A8%E0%A7%87%E0%A6%B0-%E0%A6%95%E0%A6%AF%E0%A6%BC%E0%A7%87%E0%A6%95%E0%A6%9F%E0%A6%BF-%E0%A6%AA%E0%A6%B0%E0%A7%8D%E0%A6%AF/' },
  },
  'saint-martin': {
    level: 'info',
    text: 'এই মৌসুমে দ্বীপ খোলা ১ নভেম্বর ২০২৬ থেকে ১৫ মার্চ ২০২৭। জাহাজের টিকিটের সঙ্গে অনলাইন ট্রাভেল পাস লাগে, ছেঁড়াদ্বীপে যাওয়া যায় না।',
    src: { t: 'দ্য ডেইলি স্টার বাংলা', url: 'https://bangla.thedailystar.net/life-living/travel/news-3992366' },
  },
  khoiyachora: {
    level: 'info',
    text: 'ভারী বৃষ্টিতে বন বিভাগ মিরসরাইয়ের ঝর্ণা কয়েক দিনের জন্য বন্ধ রাখে, ২০২৬ সালের জুলাইয়েও রেখেছিল।',
    src: { t: 'বাংলা ট্রিবিউন, ৮ জুলাই ২০২৬', url: 'https://www.banglatribune.com/country/955963/' },
  },
};
export const isClosed = (id: string) => NOTICE[id]?.level === 'closed';

/* ------------------------------ festivals ------------------------------ */

export type FestKind = 'folk' | 'faith' | 'culture' | 'hill';
export const FEST_KINDS: Record<FestKind, { name: string; emoji: string }> = {
  folk: { name: 'লোকজ মেলা', emoji: '🎪' },
  faith: { name: 'ধর্মীয়', emoji: '🪔' },
  culture: { name: 'সংস্কৃতি', emoji: '🎭' },
  hill: { name: 'পাহাড় ও নৃগোষ্ঠী', emoji: '🥁' },
};
export interface Festival {
  id: string;
  name: string;
  kind: FestKind;
  months: number[];
  /** the next known day; the page shows only the rule once it has passed */
  date?: string;
  end?: string;
  /** may move a day or more with the moon */
  moon?: boolean;
  rule: string;
  where: string;
  /** district id, when it belongs to one */
  d?: string;
  about: string;
  /** a book to read before going */
  book?: string;
  note?: string;
  src: Src;
}
const WIKI = (title: string): Src => ({ t: 'উইকিপিডিয়া', url: `https://bn.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}` });
const EN = (title: string): Src => ({ t: 'উইকিপিডিয়া (ইংরেজি)', url: `https://en.wikipedia.org/wiki/${title}` });
const LIST27: Src = { t: '২০২৭ সালের সরকারি ও ঐচ্ছিক ছুটির তালিকা', url: 'https://bdservicerules.com/sorkari-chutir-talika-2027/' };
const RASH: Src = { t: 'দ্য বিজনেস স্ট্যান্ডার্ড', url: 'https://www.tbsnews.net/bangladesh/raas-mela-sparks-tourism-prospects-528950' };

export const FESTIVALS: Festival[] = [
  { id: 'shakrain', name: 'সাকরাইন', kind: 'folk', months: [1], date: '2027-01-14', rule: 'পৌষের শেষ দিন, ১৪ বা ১৫ জানুয়ারি', where: 'পুরান ঢাকা', d: 'dhaka', about: 'ছাদে ছাদে দিনভর ঘুড়ি, সন্ধ্যায় আলো আর আতশবাজি।', book: 'ahsan-manzil', src: EN('Shakrain') },
  { id: 'madhumela', name: 'মধুমেলা', kind: 'folk', months: [1], rule: 'মাইকেল মধুসূদন দত্তের জন্মদিন ২৫ জানুয়ারি ঘিরে', where: 'সাগরদাঁড়ি, যশোর', d: 'jashore', about: 'কপোতাক্ষের পাড়ে কবির গ্রামে মেলা আর কবিতা।', book: 'sagardari', note: '২০২৬ সালে মেলা হয়নি, এবার হবে কি না জেনে নিন।', src: { t: 'ইত্তেফাক, জানুয়ারি ২০২৬', url: 'https://www.ittefaq.com.bd/771735/' } },
  { id: 'boimela', name: 'অমর একুশে বইমেলা', kind: 'culture', months: [2], rule: 'ফেব্রুয়ারি মাসজুড়ে, তারিখ জানায় বাংলা একাডেমি', where: 'বাংলা একাডেমি ও সোহরাওয়ার্দী উদ্যান', d: 'dhaka', about: 'দেশের সবচেয়ে বড় বইমেলা।', book: 'national-museum', src: EN('Ekushey_Book_Fair') },
  { id: 'poradaha', name: 'পোড়াদহ মাছের মেলা', kind: 'folk', months: [2], date: '2027-02-10', rule: 'মাঘের শেষ বুধবার, কোনো বছর এক সপ্তাহ পরে', where: 'গাবতলী, বগুড়া', d: 'bogura', about: 'প্রায় চারশ বছরের পুরোনো মেলা, বিশাল সব মাছ দেখতে ভিড় জমে।', book: 'mahasthangarh', note: 'তারিখটা নিয়ম ধরে আমাদের হিসাব।', src: { t: 'প্রথম আলো', url: 'https://www.prothomalo.com/bangladesh/district/81nhsnnxpi' } },
  { id: 'falgun', name: 'পহেলা ফাল্গুন', kind: 'culture', months: [2], date: '2027-02-14', rule: 'প্রতি বছর ১৪ ফেব্রুয়ারি', where: 'চারুকলা, ঢাকা', d: 'dhaka', about: 'বাসন্তী রঙে বসন্তবরণ, সকাল থেকে গান।', src: EN('Pohela_Falgun') },
  { id: 'ekushe', name: 'একুশের প্রভাতফেরি', kind: 'culture', months: [2], date: '2027-02-21', rule: 'প্রতি বছর ২১ ফেব্রুয়ারি', where: 'কেন্দ্রীয় শহীদ মিনার, ঢাকা', d: 'dhaka', about: 'খালি পায়ে ফুল হাতে ভাষাশহীদদের স্মরণ।', src: LIST27 },
  { id: 'shibchaturdashi', name: 'শিবচতুর্দশী মেলা', kind: 'faith', months: [2, 3], date: '2027-03-06', moon: true, rule: 'ফাল্গুনের শিবচতুর্দশী তিথিতে', where: 'চন্দ্রনাথ ধাম, সীতাকুণ্ড', d: 'chattogram', about: 'পাহাড়চূড়ার মন্দিরে দেশজোড়া তীর্থযাত্রীর ঢল।', book: 'chandranath-hill', src: { t: 'প্রথম আলো', url: 'https://www.prothomalo.com/bangladesh/district/ruyaewe86r' } },
  { id: 'lalon-dol', name: 'লালন স্মরণোৎসব (দোলপূর্ণিমা)', kind: 'culture', months: [3], date: '2027-03-22', moon: true, rule: 'দোলপূর্ণিমায়', where: 'ছেঁউড়িয়া, কুষ্টিয়া', d: 'kushtia', about: 'আখড়াবাড়িতে বাউলদের গান আর সাধুসঙ্গ।', book: 'lalon-shah-mazar', src: WIKI('লালন মেলা') },
  { id: 'boisabi', name: 'বৈসাবি', kind: 'hill', months: [4], date: '2027-04-12', end: '2027-04-14', rule: '১২ থেকে ১৪ এপ্রিল', where: 'রাঙামাটি ও খাগড়াছড়ি', d: 'rangamati', about: 'ত্রিপুরাদের বৈসু, চাকমা আর তঞ্চঙ্গ্যাদের বিজু: নদীতে ফুল ভাসানো আর ঘরে ঘরে পাজন।', book: 'kaptai-lake', src: WIKI('বৈসাবি উৎসব') },
  { id: 'sangrai', name: 'সাংগ্রাই', kind: 'hill', months: [4], date: '2027-04-13', end: '2027-04-15', rule: '১৩ থেকে ১৫ এপ্রিল', where: 'বান্দরবান শহর', d: 'bandarban', about: 'মারমাদের নববর্ষ, শেষ দিনে পানি খেলা।', book: 'nilachol', src: WIKI('সাংগ্রাই') },
  { id: 'boishakh', name: 'পহেলা বৈশাখ', kind: 'culture', months: [4], date: '2027-04-14', rule: 'প্রতি বছর ১৪ এপ্রিল', where: 'রমনা বটমূল ও চারুকলা, ঢাকা; সারা দেশে মেলা', d: 'dhaka', about: 'ভোরের গান, শোভাযাত্রা আর বৈশাখী মেলা।', src: EN('Pohela_Boishakh') },
  { id: 'langalbandh', name: 'লাঙ্গলবন্দ অষ্টমী স্নান', kind: 'faith', months: [4], moon: true, rule: 'চৈত্রের শুক্লা অষ্টমীতে, ২০২৭ সালে এপ্রিলের মাঝামাঝি', where: 'বন্দর, নারায়ণগঞ্জ', d: 'narayanganj', about: 'ব্রহ্মপুত্রের পাড়ে পুণ্যস্নান, সঙ্গে মেলা।', src: EN('Langalbandh') },
  { id: 'boli', name: 'জব্বারের বলীখেলা', kind: 'folk', months: [4], date: '2027-04-25', rule: '১২ বৈশাখ, ২৫ এপ্রিল', where: 'লালদীঘি, চট্টগ্রাম', d: 'chattogram', about: '১৯০৯ সাল থেকে চলা কুস্তি, চারপাশে বিশাল বৈশাখী মেলা।', book: 'patenga-beach', src: WIKI('জব্বারের বলীখেলা') },
  { id: 'rabindra', name: 'রবীন্দ্রজয়ন্তী', kind: 'culture', months: [5], date: '2027-05-08', rule: '২৫ বৈশাখ, ৮ মে', where: 'শিলাইদহ (কুষ্টিয়া), পতিসর (নওগাঁ), শাহজাদপুর (সিরাজগঞ্জ)', d: 'kushtia', about: 'কবির স্মৃতিঘেরা কুঠিবাড়িতে গান আর মেলা।', book: 'shilaidaha', src: WIKI('রবীন্দ্রজয়ন্তী') },
  { id: 'buddha', name: 'বুদ্ধপূর্ণিমা', kind: 'faith', months: [5], date: '2027-05-20', moon: true, rule: 'বৈশাখী পূর্ণিমায়', where: 'সারা দেশের বৌদ্ধ বিহার', about: 'বিহারে বিহারে প্রদীপ, প্রার্থনা আর শোভাযাত্রা।', src: LIST27 },
  { id: 'nazrul', name: 'নজরুলজয়ন্তী', kind: 'culture', months: [5], date: '2027-05-25', rule: 'প্রতি বছর ২৫ মে ঘিরে', where: 'দরিরামপুর, ত্রিশাল', d: 'mymensingh', about: 'কবির ছেলেবেলার স্কুলমাঠে গান, নাটক আর মেলা।', book: 'zainul-museum', src: { t: 'দেশ রূপান্তর', url: 'https://www.deshrupantor.com/690326/%E0%A6%A4%E0%A7%8D%E0%A6%B0%E0%A6%BF%E0%A6%B6%E0%A6%BE%E0%A6%B2%E0%A7%87-%E0%A6%A4%E0%A6%BF%E0%A6%A8-%E0%A6%A6%E0%A6%BF%E0%A6%A8%E0%A6%AC%E0%A7%8D%E0%A6%AF%E0%A6%BE%E0%A6%AA%E0%A7%80-%E0%A6%A8%E0%A6%9C%E0%A6%B0%E0%A7%81%E0%A6%B2-%E0%A6%9C%E0%A6%A8%E0%A7%8D%E0%A6%AE%E0%A6%9C%E0%A7%9F%E0%A6%A8%E0%A7%8D%E0%A6%A4%E0%A7%80-%E0%A6%B6%E0%A7%81%E0%A6%B0%E0%A7%81-%E0%A6%86%E0%A6%9C' } },
  { id: 'rath', name: 'ধামরাইয়ের রথযাত্রা', kind: 'faith', months: [6, 7], moon: true, rule: 'আষাঢ়ের শুক্লা দ্বিতীয়ায়, ২০২৭ সালে জুলাইয়ের শুরুর দিকে', where: 'ধামরাই, ঢাকা', d: 'dhaka', about: 'উঁচু কাঠের রথ টানতে হাজারো মানুষ, পাশে মেলা।', src: EN('Dhamrai_Rathayatra') },
  { id: 'boat', name: 'নৌকাবাইচ', kind: 'folk', months: [8, 9, 10], rule: 'বর্ষার শেষে, তারিখ ঠিক করে স্থানীয় আয়োজকেরা', where: 'নানা জেলার নদী ও বিল', about: 'ঢোল, সারিগান আর লম্বা নৌকার দৌড়।', src: WIKI('নৌকা বাইচ') },
  { id: 'janmashtami', name: 'জন্মাষ্টমীর শোভাযাত্রা', kind: 'faith', months: [8], date: '2027-08-25', moon: true, rule: 'ভাদ্রের কৃষ্ণা অষ্টমীতে', where: 'পুরান ঢাকা', d: 'dhaka', about: 'সাজানো গাড়ি আর বাদ্য নিয়ে বড় শোভাযাত্রা।', src: LIST27 },
  { id: 'wangala', name: 'ওয়ানগালা', kind: 'hill', months: [9, 10, 11, 12], rule: 'সেপ্টেম্বর থেকে ডিসেম্বর, একেক গ্রামে একেক দিন', where: 'বৃহত্তর ময়মনসিংহের গারো গ্রাম', d: 'netrakona', about: 'গারোদের নবান্ন, ঢোলের তালে নাচ।', book: 'birishiri', src: WIKI('ওয়ানগালা') },
  { id: 'durga', name: 'দুর্গাপূজা', kind: 'faith', months: [10], date: '2027-10-07', end: '2027-10-10', moon: true, rule: 'আশ্বিনের শুক্লা সপ্তমী থেকে দশমী', where: 'সারা দেশ', about: 'মণ্ডপে মণ্ডপে আলো, শেষ দিনে বিসর্জন।', src: LIST27 },
  { id: 'jahaj', name: 'প্রবারণা ও জাহাজ ভাসা', kind: 'faith', months: [10], date: '2027-10-14', end: '2027-10-15', moon: true, rule: 'প্রবারণা পূর্ণিমায়, জাহাজ ভাসা সাধারণত পরদিন', where: 'বাঁকখালী নদী, রামু', d: 'coxsbazar', about: 'আকাশে ফানুস, নদীতে কাগজ-বাঁশের কল্পজাহাজ।', book: 'coxs-bazar-beach', src: { t: 'ইত্তেফাক', url: 'https://www.ittefaq.com.bd/616126/%E0%A6%B0%E0%A6%BE%E0%A6%AE%E0%A7%81%E0%A6%B0-%E0%A6%AC%E0%A6%BE%E0%A6%81%E0%A6%95%E0%A6%96%E0%A6%BE%E0%A6%B2%E0%A7%80-%E0%A6%A8%E0%A6%A6%E0%A7%80%E0%A6%A4%E0%A7%87-%E0%A6%95%E0%A6%B2%E0%A7%8D%E0%A6%AA-%E0%A6%9C%E0%A6%BE%E0%A6%B9%E0%A6%BE%E0%A6%9C-%E0%A6%AD%E0%A6%BE%E0%A6%B8%E0%A6%BE-%E0%A6%85%E0%A6%A8%E0%A7%81%E0%A6%B7%E0%A7%8D%E0%A6%A0%E0%A6%BE%E0%A6%A8%E0%A7%87' } },
  { id: 'lalon', name: 'লালন তিরোধান দিবস', kind: 'culture', months: [10], date: '2027-10-17', end: '2027-10-19', rule: '১ কার্তিক, ১৭ অক্টোবর থেকে সাধারণত তিন দিন', where: 'ছেঁউড়িয়া, কুষ্টিয়া', d: 'kushtia', about: 'রাতভর লালনের গান, সাধুদের মেলা।', book: 'lalon-shah-mazar', src: { t: 'যুগান্তর, অক্টোবর ২০২৬', url: 'https://www.jugantor.com/tp-news/1170079' } },
  { id: 'chibar', name: 'কঠিন চীবর দান', kind: 'faith', months: [10, 11], moon: true, rule: 'প্রবারণার পরের এক মাসে, বিহারভেদে আলাদা দিন', where: 'রাজবন বিহার, রাঙামাটি', d: 'rangamati', about: 'এক রাতে সুতা কেটে, বুনে, রং করে ভিক্ষুদের চীবর দেওয়া।', book: 'hanging-bridge-rangamati', src: WIKI('কঠিন চীবর দান') },
  { id: 'rash-manipuri', name: 'মণিপুরি মহারাসলীলা', kind: 'hill', months: [11], date: '2027-11-13', end: '2027-11-14', moon: true, rule: 'কার্তিক পূর্ণিমার রাতে', where: 'মাধবপুর ও আদমপুর, কমলগঞ্জ', d: 'moulvibazar', about: 'মাঝরাত থেকে ভোর পর্যন্ত মণিপুরি নাচে রাসলীলা।', book: 'lawachara', note: 'তারিখটা পূর্ণিমা ধরে আমাদের হিসাব।', src: { t: 'দ্য ডেইলি স্টার বাংলা', url: 'https://bangla.thedailystar.net/news/bangladesh/news-711751' } },
  { id: 'rash-kantaji', name: 'কান্তজীউ রাসমেলা', kind: 'folk', months: [11, 12], date: '2027-11-14', moon: true, rule: 'রাসপূর্ণিমা থেকে প্রায় এক মাস', where: 'কান্তজীউ মন্দির, দিনাজপুর', d: 'dinajpur', about: 'পোড়ামাটির মন্দিরের সামনে মাসজুড়ে মেলা।', book: 'kantajew-temple', note: 'তারিখটা পূর্ণিমা ধরে আমাদের হিসাব।', src: RASH },
  { id: 'rash-dublar', name: 'দুবলার চরের রাস', kind: 'faith', months: [11], moon: true, rule: 'কার্তিক পূর্ণিমায় তিন দিন', where: 'দুবলার চর, সুন্দরবন', d: 'bagerhat', about: 'সাগরপাড়ে পূজা আর পুণ্যস্নান।', note: 'মেলা ২০২১ থেকে বন্ধ। বন বিভাগ এখন শুধু সনাতন ধর্মের পুণ্যার্থীদের পাস দেয়।', src: { t: 'বাংলা ট্রিবিউন', url: 'https://www.banglatribune.com/country/khulna/978468/' } },
  { id: 'nabanna', name: 'নবান্ন উৎসব', kind: 'folk', months: [11], date: '2027-11-16', rule: '১ অগ্রহায়ণ, ১৬ নভেম্বর ঘিরে', where: 'ঢাকা আর গ্রামে গ্রামে', about: 'নতুন ধানের পিঠা, গান আর নাচ।', src: EN('Nabanna') },
  { id: 'bijoy', name: 'বিজয় দিবস', kind: 'culture', months: [12], date: '2027-12-16', rule: 'প্রতি বছর ১৬ ডিসেম্বর', where: 'জাতীয় স্মৃতিসৌধ, সাভার; সারা দেশ', d: 'dhaka', about: 'ভোরে শহীদদের শ্রদ্ধা, দিনভর বিজয়ের মেলা।', book: 'national-martyrs-memorial', src: LIST27 },
];

/* ------------------------------ trails ------------------------------ */

export type Level = 'easy' | 'medium' | 'hard';
export const LEVELS: Record<Level, string> = { easy: 'সহজ', medium: 'মাঝারি', hard: 'কঠিন' };
export interface Trail {
  id: string;
  name: string;
  d: string;
  level: Level;
  /** what is known about the walk */
  time: string;
  /** true = no published figure found, our own rough guess */
  guess?: boolean;
  months: number[];
  season: string;
  permit: string;
  care: string;
  book?: string;
  src: Src;
}
const DRY = [11, 12, 1, 2, 3];
const RAIN = [6, 7, 8, 9, 10];
/** Difficulty is our own judgement from the source's description; the page says so. */
export const TRAILS: Trail[] = [
  { id: 'lawachara', name: 'লাউয়াছড়া বনের পথ', d: 'moulvibazar', level: 'easy', time: 'আধা ঘণ্টা, ১ ঘণ্টা আর ৩ ঘণ্টার তিনটা পথ', months: DRY, season: 'শীতে হাঁটা আরাম, উল্লুকের ডাক শুনতে ভোরে যান', permit: 'ফটকে টিকিট। চিহ্ন দেওয়া পথের বাইরে নয়', care: 'বর্ষায় জোঁক আর কাদা', book: 'lawachara', src: { t: 'বাংলা ট্রিবিউন', url: 'https://www.banglatribune.com/journey/970398/' } },
  { id: 'satchari', name: 'সাতছড়ি বনের পথ', d: 'habiganj', level: 'easy', time: '১ থেকে ৩ ঘণ্টা', guess: true, months: DRY, season: 'শীত আর শুকনো মৌসুম', permit: 'বন বিভাগের ফটকে জেনে নিন', care: 'পাখি আর বানরকে খাবার দেবেন না', book: 'satchari', src: { t: 'বাংলা ট্রিবিউন', url: 'https://www.banglatribune.com/journey/969593/' } },
  { id: 'konglak', name: 'কংলাক পাহাড়, সাজেক', d: 'rangamati', level: 'easy', time: 'রুইলুই থেকে যাওয়া-আসা ১ থেকে ২ ঘণ্টা', guess: true, months: [9, 10, 11, 12, 1, 2, 3], season: 'মেঘ দেখতে ভোর, পরিষ্কার আকাশ শীতে', permit: 'সাজেকের গাড়ি নির্দিষ্ট সময়ে দল বেঁধে চলে, আগে জেনে নিন', care: 'সাজেক মাঝেমধ্যে বন্ধ থাকে, শেষ বার ছিল অক্টোবর ২০২৬-এ', book: 'sajek', src: WIKI('কংলাক পাহাড়') },
  { id: 'chandranath', name: 'চন্দ্রনাথ পাহাড়', d: 'chattogram', level: 'medium', time: 'ওঠানামা ৩ থেকে ৪ ঘণ্টা', guess: true, months: DRY, season: 'শীতে সবচেয়ে ভালো', permit: 'আলাদা অনুমতির কথা পাইনি', care: 'খাড়া সিঁড়ি, পানি সঙ্গে রাখুন, সন্ধ্যার আগে নামুন', book: 'chandranath-hill', src: WIKI('চন্দ্রনাথ পাহাড়') },
  { id: 'khoiyachora', name: 'খৈয়াছড়া ঝর্ণা', d: 'chattogram', level: 'medium', time: 'আধা দিন', guess: true, months: RAIN, season: 'বর্ষা আর তার ঠিক পরে পানি বেশি', permit: 'বড়দের টিকিট ২০ টাকা, ছোটদের ১০ (জুন ২০২৬)। গাইড বাধ্যতামূলক নয়, নিলে ভালো', care: 'ওপরের ধাপে উঠবেন না, বৃষ্টিতে হঠাৎ ঢল নামে', book: 'khoiyachora', src: { t: 'প্রথম আলো, ৯ জুন ২০২৬', url: 'https://www.prothomalo.com/bangladesh/district/zw7mqesvir' } },
  { id: 'napittachora', name: 'নাপিত্তাছড়া ট্রেইল', d: 'chattogram', level: 'medium', time: 'আধা দিন, এক পথে তিন-চারটা ঝর্ণা', guess: true, months: RAIN, season: 'বর্ষা আর তার ঠিক পরে', permit: 'টিকিট ২০ টাকা (জুন ২০২৬)। গাইড নিলে ভালো', care: 'ঝিরির পাথর পিচ্ছিল, পানিতে লুকানো গর্ত আছে', src: { t: 'প্রথম আলো, ৯ জুন ২০২৬', url: 'https://www.prothomalo.com/bangladesh/district/zw7mqesvir' } },
  { id: 'tuari', name: 'তুয়ারি মাইরাং ঝর্ণা', d: 'khagrachhari', level: 'medium', time: 'হেঁটে পৌঁছাতে প্রায় ১ ঘণ্টা', months: [6, 7, 8, 9, 10, 11, 12], season: 'সারা বছর পানি থাকে, বর্ষায় বেশি', permit: 'দীঘিনালায় স্থানীয়দের কাছে জেনে নিন', care: 'খাগড়াছড়ি-দীঘিনালা সড়কের নয় মাইল এলাকা থেকে হাঁটা শুরু', src: { t: 'প্রথম আলো, মার্চ ২০২৬', url: 'https://www.prothomalo.com/bangladesh/district/baqr9d0mba' } },
  { id: 'rema', name: 'রেমা-কালেঙ্গা অভয়ারণ্য', d: 'habiganj', level: 'medium', time: 'আধা ঘণ্টা, ১ ঘণ্টা আর ৩ ঘণ্টার তিনটা পথ', months: DRY, season: 'শীত আর শুকনো মৌসুম। বর্ষায় কাদায় হাঁটা কঠিন', permit: 'গাইড নিন। বন বিভাগের বাংলোয় থাকতে সিলেটের বিভাগীয় বন কর্মকর্তার অনুমতি লাগে', care: 'দোকান কম, খাবার-পানি সঙ্গে নিন', book: 'rema-kalenga', src: { t: 'ইউএনবি, সেপ্টেম্বর ২০২৫', url: 'https://unb.com.bd/category/Lifestyle/remakalenga-wildlife-sanctuary-in-habiganj-a-comprehensive-travel-guide/168830' } },
  { id: 'hamham', name: 'হাম হাম জলপ্রপাত', d: 'moulvibazar', level: 'hard', time: 'কলাবনপাড়া থেকে এক দিকে ২ থেকে ৩ ঘণ্টা', months: [8, 9, 10, 11], season: 'বর্ষার ঠিক পরে। শীতে পানি কমে যায়', permit: 'গাইড নিন, পাড়াতেই পাওয়া যায়', care: 'খাড়া টিলা, কাদা, ঝিরি আর জোঁক। ভোরে রওনা দিন', src: { t: 'ইউএনবি', url: 'https://unb.com.bd/category/Lifestyle/trekking-to-ham-ham-waterfall-moulvibazar-on-the-way-to-pass-the-impassable/79021' } },
  { id: 'dhuppani', name: 'ধুপপানি ঝর্ণা', d: 'rangamati', level: 'hard', time: 'বিলাইছড়ি থেকে নৌকা আর হাঁটা মিলে পুরো দিন', guess: true, months: [8, 9, 10, 11], season: 'বর্ষার শেষ থেকে হেমন্ত', permit: 'পরিচয়পত্র সঙ্গে রাখুন, অনুমতি আর গাইডের নিয়ম বিলাইছড়িতে আগে জেনে নিন', care: 'দুর্গম পথ, একা যাবেন না', src: WIKI('ধুপপানি ঝর্ণা') },
  { id: 'keokradong', name: 'বগা লেক ও কেওক্রাডং', d: 'bandarban', level: 'hard', time: 'রুমা হয়ে ২ থেকে ৩ দিন', guess: true, months: DRY, season: 'শীত', permit: 'এখন বন্ধ', care: 'নিষেধাজ্ঞা উঠলে গাইড আর নিরাপত্তা চৌকিতে নাম লেখানোর নিয়ম জেনে নিন', book: 'keokradong', src: WIKI('কেওক্রাডং') },
  { id: 'nafakhum', name: 'রেমাক্রি থেকে নাফাখুম', d: 'bandarban', level: 'hard', time: 'রেমাক্রি থেকে এক দিকে প্রায় আড়াই ঘণ্টা', months: [9, 10, 11], season: 'বর্ষার পরে, পানি থাকে কিন্তু স্রোত কমে', permit: 'এখন বন্ধ', care: 'নিষেধাজ্ঞা উঠলে থানচিতে গাইড আর নৌকা ঠিক করে যেতে হয়', book: 'nafakhum', src: WIKI('নাফাখুম জলপ্রপাত') },
];
/** Books that mean a hard walk: left out of a family's plan. */
export const HARD_BOOKS = TRAILS.filter((t) => t.level === 'hard' && t.book).map((t) => t.book!);

/* ------------------------------ train and air fares ------------------------------ */

export type Mode = 'bus' | 'train' | 'air';
export type Seat = 'chair' | 'snigdha';
export const SEATS: Record<Seat, string> = { chair: 'শোভন চেয়ার', snigdha: 'স্নিগ্ধা (এসি)' };

/**
 * Published intercity fares, ৳ one way per person, before the online charge.
 * 2024 = in force since 4 May 2024; 2025 = the six eastern routes raised on 20 Dec 2025.
 * We found no later change up to 28 Dec 2026. Only routes with a published fare are here.
 */
export const TRAINS: { a: string; b: string; chair: number; snigdha: number; end: string; since: 2024 | 2025 }[] = [
  { a: 'dhaka', b: 'chattogram', chair: 450, snigdha: 857, end: 'চট্টগ্রাম', since: 2025 },
  { a: 'dhaka', b: 'coxsbazar', chair: 759, snigdha: 1449, end: 'কক্সবাজার', since: 2025 },
  { a: 'dhaka', b: 'sylhet', chair: 410, snigdha: 788, end: 'সিলেট', since: 2025 },
  { a: 'dhaka', b: 'jamalpur', chair: 255, snigdha: 489, end: 'দেওয়ানগঞ্জ', since: 2025 },
  { a: 'chattogram', b: 'sylhet', chair: 475, snigdha: 909, end: 'সিলেট', since: 2025 },
  { a: 'chattogram', b: 'jamalpur', chair: 545, snigdha: 1041, end: 'জামালপুর', since: 2025 },
  { a: 'dhaka', b: 'kishoreganj', chair: 160, snigdha: 305, end: 'কিশোরগঞ্জ', since: 2024 },
  { a: 'dhaka', b: 'netrakona', chair: 250, snigdha: 472, end: 'মোহনগঞ্জ', since: 2024 },
  { a: 'dhaka', b: 'noakhali', chair: 310, snigdha: 593, end: 'নোয়াখালী', since: 2024 },
  { a: 'dhaka', b: 'rajshahi', chair: 405, snigdha: 771, end: 'রাজশাহী', since: 2024 },
  { a: 'dhaka', b: 'chapainawabganj', chair: 512, snigdha: 975, end: 'চাঁপাইনবাবগঞ্জ', since: 2024 },
  { a: 'dhaka', b: 'jashore', chair: 600, snigdha: 1150, end: 'বেনাপোল', since: 2024 },
  { a: 'dhaka', b: 'khulna', chair: 625, snigdha: 1196, end: 'খুলনা', since: 2024 },
  { a: 'dhaka', b: 'nilphamari', chair: 620, snigdha: 1185, end: 'চিলাহাটি', since: 2024 },
  { a: 'dhaka', b: 'rangpur', chair: 635, snigdha: 1214, end: 'রংপুর', since: 2024 },
  { a: 'dhaka', b: 'lalmonirhat', chair: 635, snigdha: 1214, end: 'লালমনিরহাট', since: 2024 },
  { a: 'dhaka', b: 'kurigram', chair: 645, snigdha: 1237, end: 'কুড়িগ্রাম', since: 2024 },
];
export const TRAIN_SRC: Src[] = [
  { t: 'ইত্তেফাক, এপ্রিল ২০২৪', url: 'https://www.ittefaq.com.bd/684904/%E0%A6%A2%E0%A6%BE%E0%A6%95%E0%A6%BE-%E0%A6%A5%E0%A7%87%E0%A6%95%E0%A7%87-%E0%A7%A7%E0%A7%AB-%E0%A6%B0%E0%A7%81%E0%A6%9F%E0%A7%87-%E0%A6%9F%E0%A7%8D%E0%A6%B0%E0%A7%87%E0%A6%A8%E0%A7%87%E0%A6%B0-%E0%A6%AD%E0%A6%BE%E0%A7%9C%E0%A6%BE-%E0%A6%AC%E0%A6%BE%E0%A7%9C%E0%A6%B2-%E0%A6%AF%E0%A6%A4' },
  { t: 'বিডিনিউজ২৪, ডিসেম্বর ২০২৫', url: 'https://bangla.bdnews24.com/bangladesh/990c816dd63e' },
];

/** fare = Novoair's published one-way fare of 25 Mar 2026; null = a flight route whose fare we couldn't find. */
export const FLIGHTS: { a: string; b: string; fare: number | null; end: string }[] = [
  { a: 'dhaka', b: 'coxsbazar', fare: 6149, end: 'কক্সবাজার' },
  { a: 'dhaka', b: 'chattogram', fare: 5849, end: 'চট্টগ্রাম' },
  { a: 'dhaka', b: 'sylhet', fare: 5849, end: 'সিলেট' },
  { a: 'dhaka', b: 'nilphamari', fare: 5949, end: 'সৈয়দপুর' },
  { a: 'dhaka', b: 'jashore', fare: null, end: 'যশোর' },
  { a: 'dhaka', b: 'rajshahi', fare: null, end: 'রাজশাহী' },
];
export const AIR_SRC: Src = { t: 'দ্য ফিন্যান্সিয়াল এক্সপ্রেস, ২৬ মার্চ ২০২৬', url: 'https://thefinancialexpress.com.bd/trade/airfares-rise-on-domestic-routes' };

const onRoute = <T extends { a: string; b: string }>(l: T[], x: string, y: string) => l.find((r) => (r.a === x && r.b === y) || (r.a === y && r.b === x));
export const trainOf = (x: string, y: string) => onRoute(TRAINS, x, y);
export const flightOf = (x: string, y: string) => onRoute(FLIGHTS, x, y);

/* ------------------------------ who is going ------------------------------ */

export type Group = 'solo' | 'friends' | 'family';
export const GROUPS: Record<Group, { name: string; emoji: string; kinds: Place['kind'][]; tips: string[] }> = {
  solo: {
    name: 'একা',
    emoji: '🎒',
    kinds: ['heritage', 'museum', 'tea', 'sea', 'river', 'faith'],
    tips: ['শহরের কাছে, দিনে দিনে ফেরা যায় এমন জায়গা দিয়ে শুরু করুন।', 'হোটেলের নাম আর ফেরার সময় বাড়ির কাউকে লিখে পাঠান।', 'রাতে পৌঁছাতে হয় এমন বাস এড়ান, বা স্টেশনের কাছে থাকুন।', 'ট্রেইলে একা যাবেন না, গাইড বা দলের সঙ্গে জুড়ে যান।'],
  },
  friends: {
    name: 'বন্ধুরা',
    emoji: '🏕️',
    kinds: ['hill', 'waterfall', 'haor', 'island', 'forest', 'sea'],
    tips: ['যাওয়ার আগে সবার কাছ থেকে সমান টাকা তুলে একজন হিসাব রাখুন, নিচের খরচ ভাগে লিখুন।', 'আটজনের বেশি হলে মাইক্রো বা চান্দের গাড়ি ভাগে সস্তা পড়তে পারে, আগে দর করুন।', 'কে কোন রুমে, আগেই ঠিক করুন।', 'পানিতে নামার আগে কে সাঁতার জানে না জেনে নিন।'],
  },
  family: {
    name: 'পরিবার',
    emoji: '👨‍👩‍👧',
    kinds: ['sea', 'park', 'museum', 'heritage', 'tea', 'river'],
    tips: ['দিনে দুইটার বেশি জায়গা রাখবেন না, দুপুরে বিশ্রাম রাখুন।', 'ছোটদের ওষুধ, শুকনা খাবার আর জন্মনিবন্ধনের কপি সঙ্গে নিন।', 'হোটেলে আগে জেনে নিন বাড়তি বিছানা আর গরম পানি আছে কি না।', 'সৈকতে আর নৌকায় ছোটদের হাত ছাড়বেন না, লাইফ জ্যাকেট পরান।'],
  },
};
