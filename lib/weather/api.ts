/**
 * আবহাওয়ার তথ্য আনা। সব কল ভিজিটরের ব্রাউজার থেকে সরাসরি যায়, সাইটের সার্ভারে কোনো কাজ পড়ে না।
 *  - মূল উৎস Open-Meteo (চাবি লাগে না; অবাণিজ্যিক সাইটের জন্য ফ্রি, CC BY 4.0)
 *  - সেটা না পেলে MET Norway (CC BY 4.0)
 *  - দুটোই না পেলে ফোনে জমা থাকা শেষ তথ্য, কখনকার সেটা বলে
 */
import { DISTRICTS } from './places';
import { dayStart, sunTimes } from './time';
import type { Agree, Air, Country, DayWx, Forecast, HourWx, NowWx, Place, Sea } from './types';

type N = number | null;
type Row = Record<string, unknown>;
const H = 3600e3;
export const FRESH = 10 * 60e3;
/** এর চেয়ে পুরোনো জমা তথ্য আর দেখানো হয় না */
export const KEEP = 24 * H;

const num = (v: unknown): N => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const at = (o: Row | undefined, key: string, i: number): N => num((o?.[key] as unknown[] | undefined)?.[i]);

export async function getJson(url: string, ms = 9000, headers?: Record<string, string>): Promise<unknown> {
  const c = new AbortController();
  const id = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal, headers });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(id);
  }
}

/* ---------- ফোনে জমা রাখা ---------- */

const PRE = 'jk_wx1_';
function load<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(PRE + key) || 'null') as T | null;
  } catch {
    return null;
  }
}
function save(key: string, v: { fetched: number }) {
  try {
    const olds = Object.keys(localStorage).filter((k) => k.startsWith(PRE) && k !== PRE + key);
    const aged = olds.map((k) => ({ k, t: Number((JSON.parse(localStorage.getItem(k) || '{}') as { fetched?: number }).fetched) || 0 })).sort((a, b) => b.t - a.t);
    aged.forEach((o, i) => {
      if (i >= 11 || Date.now() - o.t > KEEP) localStorage.removeItem(o.k);
    });
    localStorage.setItem(PRE + key, JSON.stringify(v));
  } catch {
    /* জমা রাখা না গেলেও পাতা চলে */
  }
}

/** একই জিনিস একসঙ্গে দুবার চাইলে (হোম কার্ড আর পাতা) একটাই কল যায় */
const flying = new Map<string, Promise<unknown>>();

export interface Got<T> {
  data: T;
  /** উৎস পাওয়া যায়নি, এটা আগের জমা তথ্য */
  old: boolean;
}

async function cached<T extends { fetched: number }>(key: string, fresh: number, get: () => Promise<T>, force = false): Promise<Got<T>> {
  const have = load<T>(key);
  if (!force && have && Date.now() - have.fetched < fresh) return { data: have, old: false };
  try {
    let p = flying.get(key) as Promise<T> | undefined;
    if (!p) {
      p = get().finally(() => flying.delete(key));
      flying.set(key, p);
    }
    const data = await p;
    save(key, data);
    return { data, old: false };
  } catch (e) {
    if (have && Date.now() - have.fetched < KEEP) return { data: have, old: true };
    throw e;
  }
}

const ll = (p: { lat: number; lng: number }) => `${p.lat.toFixed(2)}_${p.lng.toFixed(2)}`;

/* ---------- Open-Meteo ---------- */

const OM = 'https://api.open-meteo.com/v1/forecast';
const CUR = 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m';
const HOURLY = 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,is_day,visibility,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,soil_moisture_3_to_9cm';
const DAILY = 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_gusts_10m_max,et0_fao_evapotranspiration';

export const forecastUrl = (p: { lat: number; lng: number }) =>
  `${OM}?latitude=${p.lat}&longitude=${p.lng}&timezone=Asia%2FDhaka&timeformat=unixtime&past_days=1&forecast_days=10&current=${CUR}&hourly=${HOURLY}&daily=${DAILY}`;

export function fromOpenMeteo(j: unknown, fetched: number): Forecast {
  const o = j as { current?: Row; hourly?: Row; daily?: Row };
  const c = o.current;
  const hs = o.hourly?.time as number[] | undefined;
  const ds = o.daily?.time as number[] | undefined;
  if (!c || !hs?.length || !ds?.length || num(c.temperature_2m) == null) throw new Error('unexpected forecast shape');
  const asOf = (num(c.time) ?? fetched / 1000) * 1000;
  const every: HourWx[] = hs.map((t, i) => ({
    at: t * 1000,
    t: at(o.hourly, 'temperature_2m', i),
    feels: at(o.hourly, 'apparent_temperature', i),
    rh: at(o.hourly, 'relative_humidity_2m', i),
    // Open-Meteo-র বৃষ্টি "আগের এক ঘণ্টার", তাই এই ঘণ্টার হিসাব পরের ঘরে থাকে
    pp: at(o.hourly, 'precipitation_probability', i + 1),
    r: at(o.hourly, 'precipitation', i + 1),
    code: at(o.hourly, 'weather_code', i) ?? 0,
    day: at(o.hourly, 'is_day', i) === 1,
    ws: at(o.hourly, 'wind_speed_10m', i),
    wd: at(o.hourly, 'wind_direction_10m', i),
    gust: at(o.hourly, 'wind_gusts_10m', i),
    vis: at(o.hourly, 'visibility', i),
    uv: at(o.hourly, 'uv_index', i),
    soil: at(o.hourly, 'soil_moisture_3_to_9cm', i),
  }));
  const days: DayWx[] = ds.map((t, i) => ({
    at: dayStart(t * 1000 + 12 * H),
    code: at(o.daily, 'weather_code', i) ?? 0,
    max: at(o.daily, 'temperature_2m_max', i),
    min: at(o.daily, 'temperature_2m_min', i),
    r: at(o.daily, 'precipitation_sum', i),
    pp: at(o.daily, 'precipitation_probability_max', i),
    gust: at(o.daily, 'wind_gusts_10m_max', i),
    uv: at(o.daily, 'uv_index_max', i),
    rise: (at(o.daily, 'sunrise', i) ?? 0) * 1000,
    set: (at(o.daily, 'sunset', i) ?? 0) * 1000,
    et0: at(o.daily, 'et0_fao_evapotranspiration', i),
  }));
  const today = dayStart(asOf);
  const y = days.find((d) => d.at === today - 24 * H);
  const cur = every.find((h) => h.at <= asOf && asOf < h.at + H);
  const now: NowWx = {
    t: num(c.temperature_2m),
    feels: num(c.apparent_temperature),
    rh: num(c.relative_humidity_2m),
    r: num(c.precipitation),
    code: num(c.weather_code) ?? 0,
    day: c.is_day === 1,
    cloud: num(c.cloud_cover),
    p: num(c.pressure_msl),
    ws: num(c.wind_speed_10m),
    wd: num(c.wind_direction_10m),
    gust: num(c.wind_gusts_10m),
    vis: cur?.vis ?? null,
    uv: cur?.uv ?? null,
  };
  return { src: 'open-meteo', fetched, asOf, now, hours: every.filter((h) => h.at + H > asOf), days: days.filter((d) => d.at >= today), yday: y ? { max: y.max, min: y.min } : null };
}

/* ---------- MET Norway (বিকল্প) ---------- */

export const metNoUrl = (p: { lat: number; lng: number }) => `https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${p.lat.toFixed(2)}&lon=${p.lng.toFixed(2)}`;

/** MET Norway-র চিহ্নের নাম → WMO কোড */
export function symbolCode(s: string): number {
  const n = s.replace(/_(day|night|polartwilight)$/, '');
  if (n.includes('thunder')) return 95;
  if (n === 'clearsky') return 0;
  if (n === 'fair') return 1;
  if (n === 'partlycloudy') return 2;
  if (n === 'cloudy') return 3;
  if (n === 'fog') return 45;
  const showers = n.includes('showers');
  if (n.startsWith('light')) return showers ? 80 : 61;
  if (n.startsWith('heavy')) return showers ? 82 : 65;
  return showers ? 81 : 63;
}

/** চিহ্নে কুয়াশা না লেখা থাকলেও এলাকার অর্ধেকের বেশি কুয়াশায় ঢাকা হলে কুয়াশা ধরি */
const foggy = (code: number, area: N) => (code <= 3 && (area ?? 0) >= 50 ? 45 : code);

interface MetStep {
  time: string;
  data: { instant: { details: Row }; next_1_hours?: MetNext; next_6_hours?: MetNext };
}
interface MetNext {
  summary: { symbol_code: string };
  details?: Row;
}

export function fromMetNo(j: unknown, p: { lat: number; lng: number }, fetched: number): Forecast {
  const o = j as { properties?: { meta?: { updated_at?: string }; timeseries?: MetStep[] } };
  const ts = o.properties?.timeseries;
  if (!ts?.length) throw new Error('unexpected MET Norway shape');
  const kmh = (v: unknown) => {
    const x = num(v);
    return x == null ? null : Math.round(x * 36) / 10;
  };
  const steps = ts.map((s) => ({ at: Date.parse(s.time), d: s.data.instant.details, one: s.data.next_1_hours, six: s.data.next_6_hours }));
  const isDay = (t: number) => {
    const s = sunTimes(dayStart(t), p.lat, p.lng);
    return t >= s.rise && t < s.set;
  };
  const sym = (s: (typeof steps)[number]) => foggy(symbolCode((s.one ?? s.six)?.summary.symbol_code ?? 'cloudy'), num(s.d.fog_area_fraction));
  const hours: HourWx[] = steps
    .filter((s) => s.one && s.at + H > fetched)
    .map((s) => ({
      at: s.at,
      t: num(s.d.air_temperature),
      feels: num(s.d.apparent_air_temperature),
      rh: num(s.d.relative_humidity),
      pp: num(s.one?.details?.probability_of_precipitation),
      r: num(s.one?.details?.precipitation_amount),
      code: sym(s),
      day: isDay(s.at),
      ws: kmh(s.d.wind_speed),
      wd: num(s.d.wind_from_direction),
      gust: kmh(s.d.wind_speed_of_gust),
      vis: null,
      uv: num(s.d.ultraviolet_index_clear_sky),
      soil: null,
    }));
  if (!hours.length) throw new Error('MET Norway: no current hours');
  const by = new Map<number, DayWx & { n: number }>();
  let covered = 0;
  for (const s of steps) {
    const k = dayStart(s.at);
    let d = by.get(k);
    if (!d) {
      const sun = sunTimes(k, p.lat, p.lng);
      d = { at: k, code: 0, max: null, min: null, r: 0, pp: null, gust: null, uv: null, rise: sun.rise, set: sun.set, et0: null, n: 0 };
      by.set(k, d);
    }
    d.n++;
    const inDay = s.six && dayStart(s.at + 6 * H - 1) === k ? s.six.details : undefined;
    for (const v of [num(s.d.air_temperature), num(inDay?.air_temperature_max), num(inDay?.air_temperature_min)]) {
      if (v == null) continue;
      d.max = d.max == null ? v : Math.max(d.max, v);
      d.min = d.min == null ? v : Math.min(d.min, v);
    }
    const uv = num(s.d.ultraviolet_index_clear_sky);
    if (uv != null) d.uv = Math.max(d.uv ?? 0, uv);
    // একই ঘণ্টার বৃষ্টি দুবার যোগ না হয়: ঘণ্টার হিসাব থাকলে সেটা, নইলে ৬ ঘণ্টার
    const len = s.one ? H : 6 * H;
    if (s.at >= covered) {
      d.r = (d.r ?? 0) + (num((s.one ?? s.six)?.details?.precipitation_amount) ?? 0);
      covered = s.at + len;
    }
    if (s.one || s.six) d.code = Math.max(d.code, sym(s));
  }
  const today = dayStart(fetched);
  const days = [...by.values()].filter((d) => d.at >= today && (d.at === today || d.n >= 3)).map(({ n: _n, ...d }) => ({ ...d, r: d.r == null ? null : Math.round(d.r * 10) / 10 }));
  const s0 = steps.filter((s) => s.at <= fetched).pop() ?? steps[0];
  const h0 = hours[0];
  return {
    src: 'met-no',
    fetched,
    asOf: s0.at,
    now: { t: h0.t, feels: h0.feels, rh: h0.rh, r: h0.r, code: h0.code, day: h0.day, cloud: num(s0.d.cloud_area_fraction), p: num(s0.d.air_pressure_at_sea_level), ws: h0.ws, wd: h0.wd, gust: h0.gust, vis: null, uv: h0.uv },
    hours,
    days,
    yday: null,
  };
}

/** Open-Meteo না বললে (সীমা পার বা বন্ধ) কিছুক্ষণ আর তাকে চাপ দিই না */
const PAUSE = 15 * 60e3;
let omDownUntil = 0;

export function getForecast(p: Place, force = false): Promise<Got<Forecast>> {
  return cached(
    `f_${ll(p)}`,
    FRESH,
    async () => {
      const left = omDownUntil - Date.now();
      // ফোনের ঘড়ি পেছনে সরলে বিরতি যেন আটকে না থাকে
      if (left <= 0 || left > PAUSE) {
        try {
          return fromOpenMeteo(await getJson(forecastUrl(p)), Date.now());
        } catch {
          omDownUntil = Date.now() + PAUSE;
        }
      }
      try {
        return fromMetNo(await getJson(metNoUrl(p)), p, Date.now());
      } catch (e) {
        // বিকল্পটাও না পেলে (যেমন ইন্টারনেট চলে গেলে) পরের চেষ্টায় মূল উৎসকেও আবার ডাকি
        omDownUntil = 0;
        throw e;
      }
    },
    force
  );
}

/* ---------- বাতাসের মান ---------- */

export const airUrl = (p: { lat: number; lng: number }) =>
  `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${p.lat}&longitude=${p.lng}&timezone=Asia%2FDhaka&timeformat=unixtime&forecast_days=2&current=us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide&hourly=us_aqi`;

export function fromAir(j: unknown, fetched: number): Air {
  const o = j as { current?: Row; hourly?: Row };
  if (!o.current || num(o.current.us_aqi) == null) throw new Error('unexpected air shape');
  const asOf = (num(o.current.time) ?? fetched / 1000) * 1000;
  const t = (o.hourly?.time as number[] | undefined) ?? [];
  return {
    fetched,
    asOf,
    aqi: num(o.current.us_aqi),
    pm25: num(o.current.pm2_5),
    pm10: num(o.current.pm10),
    o3: num(o.current.ozone),
    no2: num(o.current.nitrogen_dioxide),
    hours: t.map((x, i) => ({ at: x * 1000, aqi: at(o.hourly, 'us_aqi', i) })).filter((h) => h.at + H > asOf).slice(0, 24),
  };
}
export const getAir = (p: Place, force = false) => cached(`a_${ll(p)}`, 30 * 60e3, async () => fromAir(await getJson(airUrl(p)), Date.now()), force);

/* ---------- সাগরের ঢেউ ---------- */

/** উপকূল থেকে একটু ভেতরের সাগরের বিন্দু */
const SEA = [
  { id: 'coxsbazar', name: 'কক্সবাজার', lat: 21.35, lng: 91.85 },
  { id: 'stmartin', name: 'সেন্ট মার্টিন', lat: 20.6, lng: 92.2 },
  { id: 'chattogram', name: 'চট্টগ্রাম', lat: 22.1, lng: 91.6 },
  { id: 'kuakata', name: 'কুয়াকাটা', lat: 21.65, lng: 90.15 },
  { id: 'mongla', name: 'মোংলা, সুন্দরবনের মুখ', lat: 21.55, lng: 89.5 },
];
export const seaUrl = `https://marine-api.open-meteo.com/v1/marine?latitude=${SEA.map((s) => s.lat)}&longitude=${SEA.map((s) => s.lng)}&timezone=Asia%2FDhaka&timeformat=unixtime&forecast_days=3&current=wave_height,wave_period,sea_surface_temperature&daily=wave_height_max`;

export function fromSea(j: unknown, fetched: number): Sea {
  if (!Array.isArray(j) || j.length !== SEA.length) throw new Error('unexpected marine shape');
  return {
    fetched,
    points: SEA.map((s, i) => {
      const o = j[i] as { current?: Row; daily?: Row };
      const t = (o.daily?.time as number[] | undefined) ?? [];
      return { id: s.id, name: s.name, now: num(o.current?.wave_height), period: num(o.current?.wave_period), sst: num(o.current?.sea_surface_temperature), days: t.map((x, k) => ({ at: dayStart(x * 1000 + 12 * H), max: at(o.daily, 'wave_height_max', k) })) };
    }),
  };
}
export const getSea = (force = false) => cached('sea', 60 * 60e3, async () => fromSea(await getJson(seaUrl), Date.now()), force);

/* ---------- তিন মডেলের মিল ---------- */

const MODELS = ['ecmwf_ifs025', 'gfs_seamless', 'icon_seamless'];
export const agreeUrl = (p: { lat: number; lng: number }) => `${OM}?latitude=${p.lat}&longitude=${p.lng}&timezone=Asia%2FDhaka&timeformat=unixtime&forecast_days=7&models=${MODELS}&daily=precipitation_sum,temperature_2m_max`;

export function fromAgree(j: unknown, fetched: number): { fetched: number; days: Agree[] } {
  const d = (j as { daily?: Row }).daily;
  const t = d?.time as number[] | undefined;
  if (!d || !t) throw new Error('unexpected models shape');
  return {
    fetched,
    days: t.map((x, i) => {
      const rain = MODELS.map((m) => at(d, `precipitation_sum_${m}`, i)).filter((v): v is number => v != null);
      const max = MODELS.map((m) => at(d, `temperature_2m_max_${m}`, i)).filter((v): v is number => v != null);
      return { at: dayStart(x * 1000 + 12 * H), rain: rain.filter((v) => v >= 1).length, of: rain.length, lo: max.length ? Math.min(...max) : null, hi: max.length ? Math.max(...max) : null };
    }),
  };
}
export const getAgree = (p: Place) => cached(`m_${ll(p)}`, 3 * H, async () => fromAgree(await getJson(agreeUrl(p)), Date.now()));

/* ---------- সারা দেশ ---------- */

export const countryUrl = `${OM}?latitude=${DISTRICTS.map((d) => d.lat)}&longitude=${DISTRICTS.map((d) => d.lng)}&timezone=Asia%2FDhaka&timeformat=unixtime&forecast_days=4&hourly=temperature_2m,precipitation,wind_gusts_10m,weather_code`;
const STEP = 3 * H;
export const COUNTRY_STEP = STEP;

export function fromCountry(j: unknown, now: number): Country {
  if (!Array.isArray(j) || j.length !== DISTRICTS.length) throw new Error('unexpected country shape');
  const t0 = Math.floor((now + 6 * H) / STEP) * STEP - 6 * H;
  const steps = 24;
  const rows: Country['rows'] = {};
  DISTRICTS.forEach((d, k) => {
    const h = (j[k] as { hourly?: Row }).hourly;
    const time = (h?.time as number[] | undefined) ?? [];
    const row = { t: [] as N[], r: [] as N[], g: [] as N[], c: [] as number[] };
    for (let s = 0; s < steps; s++) {
      const i0 = time.indexOf((t0 + s * STEP) / 1000);
      const idx = i0 < 0 ? [] : [i0, i0 + 1, i0 + 2].filter((i) => i < time.length);
      const pick = (key: string, plus = 0) => idx.map((i) => at(h, key, i + plus)).filter((v): v is number => v != null);
      const t = pick('temperature_2m');
      const r = pick('precipitation', 1);
      const g = pick('wind_gusts_10m');
      const c = pick('weather_code');
      row.t.push(t.length ? Math.round(t.reduce((a, b) => a + b, 0) / t.length) : null);
      row.r.push(r.length ? Math.round(r.reduce((a, b) => a + b, 0) * 10) / 10 : null);
      row.g.push(g.length ? Math.round(Math.max(...g)) : null);
      row.c.push(c.length ? Math.max(...c) : 0);
    }
    rows[d.id] = row;
  });
  if (!Object.values(rows).some((r) => r.t.some((v) => v != null))) throw new Error('empty country data');
  return { ok: true, at: now, src: 'open-meteo', t0, steps, rows };
}

/**
 * Open-Meteo না বললে সারা দেশের বিকল্প: MET Norway, প্রতি জেলার আলাদা উত্তর।
 * প্রথম দুই দিন ঘণ্টায় ঘণ্টায়, তারপর ৬ ঘণ্টার হিসাব; দমকা হাওয়া এতে নেই।
 */
export function fromMetCountry(all: (unknown | null)[], now: number): Country {
  const t0 = Math.floor((now + 6 * H) / STEP) * STEP - 6 * H;
  const steps = 24;
  const rows: Country['rows'] = {};
  let good = 0;
  DISTRICTS.forEach((d, k) => {
    const ts = (all[k] as { properties?: { timeseries?: MetStep[] } } | null)?.properties?.timeseries ?? [];
    const es = ts
      .map((s) => ({ at: Date.parse(s.time), t: num(s.data.instant.details.air_temperature), fog: num(s.data.instant.details.fog_area_fraction), n: s.data.next_1_hours ?? s.data.next_6_hours, len: s.data.next_1_hours ? H : 6 * H }))
      .filter((e) => e.n);
    const row = { t: [] as N[], r: [] as N[], g: [] as N[], c: [] as number[] };
    for (let s = 0; s < steps; s++) {
      const a = t0 + s * STEP;
      const b = a + STEP;
      // এই তিন ঘণ্টার ভেতরে পড়া হিসাব; ৬ ঘণ্টার হিসাবের যতটুকু এখানে পড়ে ততটুকু বৃষ্টি
      const on = es.filter((e, i) => e.at < b && Math.min(e.at + e.len, es[i + 1]?.at ?? Infinity) > a);
      const ins = on.filter((e) => e.at >= a);
      const ref = (ins.length ? ins : on).map((e) => e.t).filter((v): v is number => v != null);
      row.t.push(ref.length ? Math.round(ref.reduce((x, y) => x + y, 0) / ref.length) : null);
      row.r.push(on.length ? Math.round(on.reduce((x, e) => x + ((num(e.n?.details?.precipitation_amount) ?? 0) * (Math.min(b, e.at + e.len) - Math.max(a, e.at))) / e.len, 0) * 10) / 10 : null);
      row.g.push(null);
      row.c.push(on.length ? Math.max(...on.map((e) => foggy(symbolCode(e.n!.summary.symbol_code), e.fog))) : 0);
    }
    if (row.t[1] != null) good++;
    rows[d.id] = row;
  });
  if (good < 50) throw new Error(`MET Norway: only ${good} districts`);
  return { ok: true, at: now, src: 'met-no', t0, steps, rows };
}

/** আগে সাইটের তৈরি ছবি (আধা ঘণ্টায় একবার বানানো), না পেলে সরাসরি উৎস */
export async function getCountry(force = false): Promise<Got<Country>> {
  const r = await cached('bd', 20 * 60e3, async () => {
    try {
      const c = (await getJson('/weather/country.json')) as Country;
      if (c?.ok && Date.now() - c.at < 6 * H) return { ...c, fetched: Date.now() };
    } catch {
      /* নিচে সরাসরি */
    }
    return { ...fromCountry(await getJson(countryUrl, 15000), Date.now()), fetched: Date.now() };
  }, force);
  return r;
}
