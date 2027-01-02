/**
 * পরীক্ষা আর প্রিভিউর জন্য বানানো নমুনা, উৎসগুলোর উত্তরের আসল আকারে। আসল আবহাওয়া নয়, সাইটে কখনো ব্যবহার হয় না।
 */
const H = 3600, DAY = 86400, OFF = 6 * H;
const dayStart = (s) => Math.floor((s + OFF) / DAY) * DAY - OFF;
const wave = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
const S = {
  winter: { min: 12, max: 25, rh: 78, rain: () => 0, fog: true, ws: 5, gust: 12 },
  monsoon: { min: 25.5, max: 30.5, rh: 88, rain: (k, h) => (wave(k, 1) > 0.35 ? (h % 24 > 11 ? 5.5 : 2.2) * wave(h, k) : 0), ws: 16, gust: 42 },
  storm: { min: 24, max: 36.8, rh: 62, rain: (k, h) => (h % 24 >= 17 && h % 24 <= 20 && wave(k, 2) > 0.3 ? 9 * wave(h, k) : 0), thunder: true, ws: 14, gust: 68 },
};
function hour(sc, t, lat) {
  const c = S[sc], d = Math.floor((t + OFF) / DAY), h = Math.floor(((t + OFF) % DAY) / H);
  const warm = Math.max(0, Math.sin(((h - 7) / 24) * 2 * Math.PI)) ** 0.8, cool = 1 - warm;
  const north = (24 - lat) * (sc === 'winter' ? 0.9 : 0.1);
  const jig = (wave(d, 5) - 0.5) * 2.4;
  const temp = c.min + (c.max - c.min) * (h >= 7 && h <= 19 ? 0.25 + 0.75 * warm : 0.22 * cool * ((24 - ((h + 5) % 24)) / 24)) + jig + north;
  const r = +Math.max(0, c.rain(d, d * 24 + h)).toFixed(1);
  const fog = c.fog && h >= 2 && h <= 8;
  const code = c.thunder && r > 1 ? 95 : r > 4 ? 65 : r > 1 ? 63 : r > 0.1 ? 61 : fog ? 45 : wave(d * 24 + h, 3) > 0.6 ? 2 : sc === 'monsoon' ? 3 : 1;
  const uv = h >= 7 && h <= 17 ? +(Math.sin(((h - 6) / 12) * Math.PI) * (sc === 'winter' ? 5 : 10)).toFixed(1) : 0;
  return { temp: +temp.toFixed(1), rh: Math.round(Math.min(98, c.rh + (h < 8 || h > 20 ? 14 : -18 * warm))), feels: +(temp + (temp > 27 ? 5 : 0)).toFixed(1), pp: r > 0.1 ? Math.round(55 + 40 * wave(h, d)) : Math.round(18 * wave(h, d)), r, code, day: h >= 6 && h < 18 ? 1 : 0, vis: fog ? 150 + Math.round(500 * wave(h, d)) : 12000, ws: +(c.ws * (0.6 + 0.8 * wave(h, 4))).toFixed(1), wd: sc === 'winter' ? 320 : 170, gust: +(c.gust * (r > 1 ? 1 : 0.45 + 0.3 * wave(h, 6))).toFixed(1), uv, soil: 0.27 };
}
function series(sc, t0, n, lat) { return Array.from({ length: n }, (_, i) => ({ t: t0 + i * H, ...hour(sc, t0 + i * H, lat) })); }

export function forecast(sc, now, lat = 24.74) {
  const s = Math.floor(now / 1000), t0 = dayStart(s) - DAY, hs = series(sc, t0, 11 * 24, lat), c = hour(sc, s, lat);
  const k = (f) => hs.map(f), days = Array.from({ length: 11 }, (_, i) => hs.slice(i * 24, i * 24 + 24));
  const cur = Math.floor(s / 900) * 900;
  return {
    latitude: lat, utc_offset_seconds: OFF,
    current: { time: cur, temperature_2m: c.temp, relative_humidity_2m: c.rh, apparent_temperature: c.feels, is_day: c.day, precipitation: c.r, weather_code: c.code, cloud_cover: c.code > 2 ? 90 : 30, pressure_msl: sc === 'winter' ? 1016 : 1003, wind_speed_10m: c.ws, wind_direction_10m: c.wd, wind_gusts_10m: c.gust },
    hourly: { time: k((x) => x.t), temperature_2m: k((x) => x.temp), relative_humidity_2m: k((x) => x.rh), apparent_temperature: k((x) => x.feels), precipitation_probability: k((x) => hour(sc, x.t - H, lat).pp), precipitation: k((x) => hour(sc, x.t - H, lat).r), weather_code: k((x) => x.code), is_day: k((x) => x.day), visibility: k((x) => x.vis), wind_speed_10m: k((x) => x.ws), wind_direction_10m: k((x) => x.wd), wind_gusts_10m: k((x) => x.gust), uv_index: k((x) => x.uv), soil_moisture_3_to_9cm: k((x) => x.soil) },
    daily: { time: days.map((d) => d[0].t), weather_code: days.map((d) => Math.max(...d.map((x) => x.code))), temperature_2m_max: days.map((d) => Math.max(...d.map((x) => x.temp))), temperature_2m_min: days.map((d) => Math.min(...d.map((x) => x.temp))), sunrise: days.map((d) => d[0].t + (sc === 'winter' ? 6.66 : 5.8) * H), sunset: days.map((d) => d[0].t + (sc === 'winter' ? 17.33 : 17.8) * H), uv_index_max: days.map((d) => Math.max(...d.map((x) => x.uv))), precipitation_sum: days.map((d) => +d.reduce((a, x) => a + x.r, 0).toFixed(1)), precipitation_probability_max: days.map((d) => Math.max(...d.map((x) => x.pp))), wind_gusts_10m_max: days.map((d) => Math.max(...d.map((x) => x.gust))), et0_fao_evapotranspiration: days.map((_, i) => +(sc === 'winter' ? 2.4 : 4.1 + 0.2 * wave(i, 3)).toFixed(2)) },
  };
}
export function country(sc, now, points) {
  const t0 = dayStart(Math.floor(now / 1000));
  return points.map(([lat, lng]) => {
    const hs = series(sc, t0, 96, lat), local = (x) => (sc === 'monsoon' && lng > 91 ? 2.2 : 0.4 + wave(lat, lng) * 0.8);
    return { hourly: { time: hs.map((x) => x.t), temperature_2m: hs.map((x) => x.temp), precipitation: hs.map((x) => +(x.r * local(x)).toFixed(1)), wind_gusts_10m: hs.map((x) => +(x.gust * (0.8 + 0.3 * wave(lng, lat))).toFixed(1)), weather_code: hs.map((x) => x.code) } };
  });
}
export function air(sc, now) {
  const s = Math.floor(now / H / 1000) * H, base = { winter: 172, monsoon: 48, storm: 92 }[sc];
  return { current: { time: s, us_aqi: base, pm2_5: base * 0.52, pm10: base * 0.8, ozone: 60, nitrogen_dioxide: 21 }, hourly: { time: Array.from({ length: 48 }, (_, i) => dayStart(s) + i * H), us_aqi: Array.from({ length: 48 }, (_, i) => Math.round(base * (0.85 + 0.35 * wave(i, 2)))) } };
}
export function sea(sc, now) {
  const t = dayStart(Math.floor(now / 1000)), b = { winter: 0.6, monsoon: 2.7, storm: 1.3 }[sc];
  return [0, 1, 2, 3, 4].map((i) => ({ current: { wave_height: +(b * (0.8 + 0.1 * i)).toFixed(2), wave_period: 7, sea_surface_temperature: sc === 'winter' ? 24 : 29 }, daily: { time: [t, t + DAY, t + 2 * DAY], wave_height_max: [b, b * 1.1, b * 0.9].map((x) => +x.toFixed(2)) } }));
}
export function models(sc, now, lat = 24.74) {
  const d = forecast(sc, now, lat).daily, n = d.time.slice(1, 8);
  const o = { time: n };
  ['ecmwf_ifs025', 'gfs_seamless', 'icon_seamless'].forEach((m, k) => {
    o[`precipitation_sum_${m}`] = n.map((_, i) => +(d.precipitation_sum[i + 1] * (k === 2 && i > 3 ? 0 : 1)).toFixed(1));
    o[`temperature_2m_max_${m}`] = n.map((_, i) => +(d.temperature_2m_max[i + 1] + (k - 1) * (0.5 + i * 0.4)).toFixed(1));
  });
  return { daily: o };
}
/** MET Norway-র আকারে: প্রথম ৫০ ঘণ্টা ঘণ্টায়, তারপর ৬ ঘণ্টায় */
export function metno(sc, now, lat = 24.74) {
  const t0 = Math.floor(now / 1000 / H) * H, out = [];
  const step = (t, six) => {
    const x = hour(sc, t, lat), n = Array.from({ length: 6 }, (_, i) => hour(sc, t + i * H, lat));
    const sym = x.r > 4 ? 'heavyrain' : x.r > 0.1 ? 'lightrain' : x.code === 45 ? 'fog' : 'partlycloudy_day';
    const o = { time: new Date(t * 1000).toISOString().slice(0, 19) + 'Z', data: { instant: { details: { air_pressure_at_sea_level: 1016, air_temperature: x.temp, apparent_air_temperature: x.feels, cloud_area_fraction: 40, relative_humidity: x.rh, ultraviolet_index_clear_sky: x.uv, wind_from_direction: x.wd, wind_speed: +(x.ws / 3.6).toFixed(1) } }, next_6_hours: { summary: { symbol_code: sym }, details: { air_temperature_max: Math.max(...n.map((q) => q.temp)), air_temperature_min: Math.min(...n.map((q) => q.temp)), precipitation_amount: +n.reduce((a, q) => a + q.r, 0).toFixed(1) } } } };
    if (!six) o.data.next_1_hours = { summary: { symbol_code: sym }, details: { precipitation_amount: x.r } };
    return o;
  };
  let t = t0;
  for (; t < t0 + 50 * H; t += H) out.push(step(t, false));
  for (t = Math.ceil(t / 21600) * 21600; t < t0 + 9 * DAY; t += 21600) out.push(step(t, true));
  return { type: 'Feature', properties: { meta: { updated_at: new Date(now).toISOString() }, timeseries: out } };
}
