/** আবহাওয়া সেকশনের সব ধরনের তথ্য (client-safe)। সময় সব জায়গায় epoch ms, দেখানোর সময় বাংলাদেশের ঘড়িতে। */

export interface Place {
  /** 'd:dhaka' = জেলা, 'u:12' = উপজেলা, 'gps' = নিজের অবস্থান */
  id: string;
  name: string;
  sub: string;
  lat: number;
  lng: number;
  /** জেলার id (districts.json) */
  d: string;
}

type N = number | null;

export interface HourWx {
  at: number;
  t: N;
  feels: N;
  rh: N;
  /** বৃষ্টির সম্ভাবনা % (বিকল্প উৎসে থাকে না) */
  pp: N;
  /** এই ঘণ্টার বৃষ্টি, মিমি */
  r: N;
  code: number;
  day: boolean;
  ws: N;
  wd: N;
  gust: N;
  /** কতদূর দেখা যায়, মিটার */
  vis: N;
  uv: N;
  /** মাটির আর্দ্রতা (m³/m³), ৩–৯ সেমি গভীরে */
  soil: N;
}

export interface DayWx {
  /** ওই দিনের শুরু (বাংলাদেশ সময় রাত ১২টা) */
  at: number;
  code: number;
  max: N;
  min: N;
  r: N;
  pp: N;
  gust: N;
  uv: N;
  rise: number;
  set: number;
  /** মাটি ও গাছ থেকে উড়ে যাওয়া পানি, মিমি */
  et0: N;
}

export interface NowWx {
  t: N;
  feels: N;
  rh: N;
  r: N;
  code: number;
  day: boolean;
  cloud: N;
  p: N;
  ws: N;
  wd: N;
  gust: N;
  vis: N;
  uv: N;
}

export type Source = 'open-meteo' | 'met-no';

export interface Forecast {
  src: Source;
  /** ভিজিটরের ফোনে কখন আনা হয়েছে */
  fetched: number;
  /** উৎসের হিসাবে কোন সময়ের তথ্য */
  asOf: number;
  now: NowWx;
  hours: HourWx[];
  days: DayWx[];
  /** গতকালের সর্বোচ্চ ও সর্বনিম্ন (তুলনার জন্য) */
  yday: { max: N; min: N } | null;
}

/** আবহাওয়া অধিদপ্তরের একটি সতর্কতা, তাদের নিজের ভাষায় */
export interface OfficialAlert {
  id: string;
  sent: number;
  /** কখন থেকে; না থাকলে effective বা sent */
  from: number;
  /** null = মেয়াদ জানা যায়নি */
  until: number | null;
  severity: 'Extreme' | 'Severe' | 'Moderate' | 'Minor' | 'Unknown';
  event: string;
  headline: string;
  text: string;
  advice: string;
  lang: 'bn' | 'en';
  areas: string[];
  /** অধিদপ্তরের মানচিত্রের ভেতরে পড়া জেলা; null = মানচিত্র দেওয়া নেই */
  districts: string[] | null;
  url: string;
}

export interface AlertFeed {
  ok: boolean;
  /** অধিদপ্তরের ফিড শেষ কখন পড়া হয়েছে */
  at: number;
  alerts: OfficialAlert[];
}

/** ৬৪ জেলার তিন দিনের ছবি, প্রতি ৩ ঘণ্টায় একটি ধাপ */
export interface Country {
  ok: boolean;
  at: number;
  /** পুরোনো জমা কপিতে না-ও থাকতে পারে */
  src?: Source;
  /** প্রথম ধাপের শুরু */
  t0: number;
  steps: number;
  rows: Record<string, { t: N[]; r: N[]; g: N[]; c: number[] }>;
}

export interface Air {
  fetched: number;
  asOf: number;
  aqi: N;
  pm25: N;
  pm10: N;
  o3: N;
  no2: N;
  /** ঘণ্টাভিত্তিক AQI, এখন থেকে */
  hours: { at: number; aqi: N }[];
}

export interface SeaPoint {
  id: string;
  name: string;
  now: N;
  period: N;
  sst: N;
  /** পরের তিন দিনের সর্বোচ্চ ঢেউ, মিটার */
  days: { at: number; max: N }[];
}
export interface Sea {
  fetched: number;
  points: SeaPoint[];
}

/** তিনটি আলাদা মডেল একই দিনে কী বলছে */
export interface Agree {
  at: number;
  rain: number;
  of: number;
  lo: N;
  hi: N;
}
