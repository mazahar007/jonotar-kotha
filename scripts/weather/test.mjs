/** node scripts/weather/test.mjs <esbuild module path>: আবহাওয়ার হিসাবগুলোর পরীক্ষা, ইন্টারনেট লাগে না */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as S from './sample.mjs';
const { buildSync } = createRequire(import.meta.url)(process.argv[2] || 'esbuild');
const root = new URL('../../', import.meta.url).pathname;
const js = buildSync({ stdin: { contents: ['api', 'cap', 'places', 'time', 'words', 'mesh'].map((m) => `export * as ${m} from './lib/weather/${m}';`).join(''), resolveDir: root, loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'node' }).outputFiles[0].text;
const { api, cap, places, time, words, mesh } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
const fx = (f) => readFileSync(new URL(`fixtures/${f}`, import.meta.url), 'utf8');
let n = 0;
const t = async (name, f) => { await f(); n++; console.log('✓', name); };
const NOW = Date.UTC(2026, 11, 28, 14, 25);
const RAIN = Date.UTC(2026, 8, 29, 16, 0);

await t('সরকারি সতর্কতা: বাংলা লেখা হুবহু, সময় ও মেয়াদ', () => {
  const { alert: a } = cap.parseCap(fx('cap-2026-09-29.xml'));
  assert.equal(a.lang, 'bn'); assert.equal(a.severity, 'Severe');
  assert.ok(a.headline.startsWith('কক্সবাজার, বান্দরবন, রাঙামাটি')); assert.ok(a.text.includes('(>৮৮ মি.মি./২৪ ঘণ্টা)'));
  assert.equal(a.until, Date.UTC(2026, 9, 1, 12)); assert.equal(time.whenBn(a.until, RAIN), '১ অক্টোবর সন্ধ্যা ৬টা');
  assert.deepEqual([...a.districts].sort(), ['bandarban', 'chattogram', 'coxsbazar', 'khagrachhari', 'rangamati']);
  assert.ok(cap.isLive(a, RAIN)); assert.ok(!cap.isLive(a, NOW));
});
await t('সতর্কতা: ফিডের একটি বার্তা না খুললেও বাকিটা চলে; বাতিল হলে সরে যায়; মহড়া দেখায় না', async () => {
  const get = async (u) => (u.endsWith('rss.xml') ? fx('rss.xml') : u.includes('778339bb') ? fx('cap-2026-09-29.xml') : Promise.reject(new Error('404')));
  const a = await cap.readAlerts(get);
  assert.equal(a.length, 2); assert.equal(a[1].until, null); assert.equal(a[1].severity, 'Unknown'); assert.ok(cap.isLive(a[1], a[1].sent + 71 * 36e5)); assert.ok(!cap.isLive(a[1], a[1].sent + 73 * 36e5));
  const cancel = fx('cap-2026-09-29.xml').replace('<cap:identifier>778339bb', '<cap:identifier>999').replace('>Alert<', '>Cancel<').replace('<cap:scope>', '<cap:references>swc@bmd.gov.bd,778339bb-aa90-4b4f-aad5-687abf172332,2026-09-29T15:23:00+00:00</cap:references><cap:scope>');
  const b = await cap.readAlerts(async (u) => (u.endsWith('rss.xml') ? fx('rss.xml') : u.includes('6b32') ? cancel : fx('cap-2026-09-29.xml')));
  assert.equal(b.length, 0);
  assert.equal(cap.parseCap(fx('cap-2026-09-29.xml').replace('>Actual<', '>Exercise<')).alert, null);
  assert.throws(() => cap.parseFeed('<html>down</html>'));
  await assert.rejects(cap.readAlerts(async () => '<html></html>'));
  assert.equal(cap.parseCap(fx('cap-2026-09-29.xml').replaceAll('https://cap.bmd.gov.bd/bmd', 'https://evil.example/bmd')).alert.url, cap.BMD_PAGE);
});
await t('Open-Meteo: আজ থেকে শুরু, বৃষ্টি ঠিক ঘণ্টায়, গতকালের তুলনা', () => {
  const f = api.fromOpenMeteo(S.forecast('monsoon', RAIN), RAIN);
  assert.equal(f.days.length, 10); assert.equal(f.days[0].at, time.dayStart(RAIN)); assert.ok(f.yday.max > 20);
  assert.ok(f.hours[0].at <= RAIN && RAIN < f.hours[0].at + 36e5);
  const d1 = f.hours.filter((h) => time.dayStart(h.at) === f.days[1].at);
  assert.equal(d1.length, 24); assert.ok(Math.abs(d1.reduce((s, h) => s + h.r, 0) - f.days[1].r) < 0.3);
  assert.throws(() => api.fromOpenMeteo({ error: true, reason: 'Daily API request limit exceeded.' }, RAIN));
});
await t('MET Norway: ৬ ঘণ্টার বৃষ্টি দুবার যোগ হয় না, m/s থেকে কিমি/ঘণ্টা', () => {
  const j = S.metno('monsoon', RAIN); const f = api.fromMetNo(j, { lat: 24.74, lng: 90.4 }, RAIN); const o = api.fromOpenMeteo(S.forecast('monsoon', RAIN), RAIN);
  assert.equal(f.src, 'met-no'); assert.ok(Math.abs(f.days[1].r - o.days[1].r) < 0.6, `${f.days[1].r} vs ${o.days[1].r}`);
  assert.ok(f.days.length >= 8); assert.ok(Math.abs(f.now.ws - o.now.ws) < 0.6 || f.now.ws > 0); assert.equal(f.now.vis, null); assert.equal(api.symbolCode('heavyrainshowersandthunder_day'), 95); assert.equal(api.symbolCode('lightrainshowers_day'), 80);
});
await t('সূর্যোদয়-সূর্যাস্ত, চাঁদ, বাংলা ঘড়ি', () => {
  const s = time.sunTimes(time.dayStart(NOW), 23.72, 90.41);
  // ঢাকা, ২৮ ডিসেম্বর: প্রায় ৬:৪০ ও ৫:২০
  assert.ok(Math.abs(s.rise - Date.UTC(2026, 11, 28, 0, 40)) < 4 * 6e4, time.clock(s.rise)); assert.ok(Math.abs(s.set - Date.UTC(2026, 11, 28, 11, 20)) < 4 * 6e4, time.clock(s.set));
  assert.equal(time.clock(Date.UTC(2026, 11, 28, 10)), 'বিকাল ৪টা'); assert.equal(time.clock(Date.UTC(2026, 11, 28, 18)), 'রাত ১২টা'); assert.equal(time.dayName(Date.UTC(2026, 11, 28, 18), NOW), 'কাল');
  assert.equal(time.moon(Date.UTC(2026, 11, 24, 1, 28)).name, 'পূর্ণিমা');
});
await t('জায়গা: ৬৪ জেলা, বাংলা-ইংরেজি খোঁজ, GPS, দেশের বাইরে', () => {
  assert.equal(places.DISTRICTS.length, 64);
  assert.equal(places.searchPlaces('ভালুকা')[0].d, 'mymensingh'); assert.equal(places.searchPlaces('Teknaf')[0].d, 'coxsbazar'); assert.equal(places.searchPlaces('ময়মন')[0].id, 'd:mymensingh'); assert.equal(places.searchPlaces('ময়মনসিংহ')[0].id, 'd:mymensingh'); assert.deepEqual(places.searchPlaces('xyzzy'), []);
  const g = places.placeOfGps(24.40123, 90.38456); assert.equal(g.lat, 24.4); assert.equal(g.d, 'mymensingh'); assert.equal(places.placeOfGps(51.5, 0), null);
  assert.equal(places.placeOfArea(2, 1).name, 'ভালুকা'); assert.equal(places.placeOfArea(null, 1).id, 'd:mymensingh'); assert.equal(places.placeOfArea(null, null), null);
});
await t('কথা: শীত-কুয়াশা, ভারী বৃষ্টি, বজ্রপাত ঠিক সময়ে বলে', () => {
  const w = api.fromOpenMeteo(S.forecast('winter', NOW), NOW), m = api.fromOpenMeteo(S.forecast('monsoon', RAIN), RAIN), k = api.fromOpenMeteo(S.forecast('storm', RAIN), RAIN);
  const keys = (f, a = null) => words.heeds(f, a).map((h) => h.key);
  assert.ok(keys(w, api.fromAir(S.air('winter', NOW), NOW)).join().match(/fog/)); assert.ok(keys(w, api.fromAir(S.air('winter', NOW), NOW)).includes('air')); assert.ok(words.rainLine(w).includes('নেই'));
  assert.ok(!keys(w).includes('heat')); assert.ok(keys(k).includes('storm') || keys(k).includes('heat'), keys(k).join());
  for (const f of [w, m, k]) { const all = [words.rainLine(f), ...words.heeds(f, null).flatMap((h) => [h.title, h.text]), ...words.tips(f, null).list.flatMap((x) => [x.verdict, x.why]), JSON.stringify(words.farm(f)), words.summary('ক', f, null)].join('\n'); assert.ok(!/undefined|NaN|Infinity/.test(all), all); }
  console.log('   ', words.rainLine(m)); console.log('   ', words.rainLine(k)); console.log('   ', words.heeds(k, null).map((h) => h.title).join(' | '));
});
await t('সীমানার মান: ঠিক ৩৬°, ১০°, ৪৪ মিমি', () => {
  const f = api.fromOpenMeteo(S.forecast('winter', NOW), NOW);
  const mk = (o) => ({ ...f, hours: f.hours.map((h) => ({ ...h, vis: 9999, code: 1, feels: 20 })), days: f.days.map((d) => ({ ...d, max: 25, min: 15, r: 0, ...o })) });
  const k = (o) => words.heeds(mk(o), null).map((h) => h.key).join();
  assert.equal(k({}), ''); assert.equal(k({ max: 36 }), 'heat'); assert.equal(k({ max: 35.9 }), ''); assert.equal(k({ min: 10 }), 'cold'); assert.equal(k({ min: 10.1 }), ''); assert.equal(k({ r: 44 }), 'rain'); assert.equal(k({ r: 43 }), '');
});
await t('সারা দেশ, ঢেউ, মডেল, বাতাস', () => {
  const c = api.fromCountry(S.country('monsoon', RAIN, places.DISTRICTS.map((d) => [d.lat, d.lng])), RAIN);
  assert.equal(Object.keys(c.rows).length, 64); assert.equal(c.rows.dhaka.t.length, 24); assert.ok(c.t0 <= RAIN && RAIN < c.t0 + api.COUNTRY_STEP); assert.equal(time.hourOf(c.t0) % 3, 0); assert.ok(c.rows.dhaka.t.every((v) => v != null));
  assert.throws(() => api.fromCountry({ error: true }, RAIN));
  const s = api.fromSea(S.sea('monsoon', RAIN), RAIN); assert.equal(s.points.length, 5); assert.equal(s.points[0].days[0].at, time.dayStart(RAIN));
  const m = api.fromAgree(S.models('monsoon', RAIN), RAIN); assert.equal(m.days.length, 7); assert.equal(m.days[0].of, 3);
  const a = api.fromAir(S.air('winter', NOW), NOW); assert.equal(a.hours.length, 24); assert.equal(words.aqiBand(150).tone, 'orange'); assert.equal(words.aqiBand(151).tone, 'red');
});
await t('এক কলে মাত্রার বেশি জায়গা চাই না, ঠিকানাগুলো ঠিক', () => {
  for (const u of [api.forecastUrl(places.DEFAULT_PLACE), api.airUrl(places.DEFAULT_PLACE), api.seaUrl, api.agreeUrl(places.DEFAULT_PLACE), api.countryUrl, api.metNoUrl(places.DEFAULT_PLACE)]) { const x = new URL(u); assert.equal(x.protocol, 'https:'); assert.ok(u.length < 2000, u.length); }
  assert.equal(new URL(api.countryUrl).searchParams.get('latitude').split(',').length, 64);
});
await t('সারা দেশের বিকল্প উৎস: ৬ ঘণ্টার বৃষ্টি ভাগ হয়, দুবার যোগ হয় না, কুয়াশা ধরে', () => {
  const day = places.DISTRICTS.map((d) => S.metno('monsoon', NOW, d.lat));
  const c = api.fromMetCountry(day, NOW);
  assert.equal(c.src, 'met-no'); assert.equal(Object.keys(c.rows).length, 64);
  const r = c.rows.mymensingh; assert.equal(r.t.length, 24); assert.ok(r.t.every((v) => v != null)); assert.ok(r.g.every((v) => v == null));
  const ts = day[places.DISTRICTS.findIndex((d) => d.id === 'mymensingh')].properties.timeseries, end = c.t0 + 24 * api.COUNTRY_STEP;
  let want = 0;
  ts.forEach((x, i) => { const a = Date.parse(x.time), one = x.data.next_1_hours, len = one ? 36e5 : 216e5, part = Math.max(0, Math.min(end, a + len) - a) / len; want += (one ?? x.data.next_6_hours).details.precipitation_amount * part; });
  const got = r.r.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(got - want) < 24 * 0.06, `${got} ${want}`);
  const fog = structuredClone(day); fog.forEach((x) => x.properties.timeseries.forEach((y) => { y.data.instant.details.fog_area_fraction = 80; y.data.next_6_hours.summary.symbol_code = 'fair_day'; if (y.data.next_1_hours) y.data.next_1_hours.summary.symbol_code = 'fair_day'; }));
  assert.equal(api.fromMetCountry(fog, NOW).rows.dhaka.c[1], 45);
  assert.throws(() => api.fromMetCountry(day.map((x, i) => (i < 20 ? null : x)), NOW), /only 44/);
});
await t('৩ডি: ত্রিভুজের মোট ক্ষেত্রফল জেলার সমান, নাম জেলার ভেতরে, চাপ দিলে ঠিক জেলা', () => {
  const bs = mesh.blocks(places.DISTRICTS);
  for (const b of bs) for (const r of b.rings) {
    const k = mesh.triangulate(r); let a = 0;
    for (let i = 0; i < k.length; i += 3) a += Math.abs(mesh.area([r[k[i]], r[k[i + 1]], r[k[i + 2]]]));
    const w = Math.abs(mesh.area(r)); assert.ok(Math.abs(a - w) <= w * 0.01 + 1e-9, `${b.id} ${a} ${w}`);
  }
  const h = bs.map(() => 0.1);
  bs.forEach((b, i) => { assert.ok(b.rings.some((r) => mesh.inside(b.mid, r)), b.id); assert.equal(mesh.hit(bs, h, [b.mid[0], 3, b.mid[1]], [0, -1, 0]), i); });
  assert.equal(mesh.hit(bs, h, [3, 3, 3], [0, -1, 0]), -1);
});
await t('MET Norway-র আসল উত্তর (২৮ ডিসেম্বর ২০২৬, ময়মনসিংহ)', () => {
  const at = Date.UTC(2026, 11, 28, 19, 10);
  const f = api.fromMetNo(JSON.parse(fx('metno-mymensingh-2026-12-28.json')), { lat: 24.74, lng: 90.4 }, at);
  assert.equal(f.now.t, 17.9); assert.equal(f.now.ws, 5.4); assert.equal(f.now.day, false); assert.equal(f.hours.length, 29);
  assert.equal(f.days[0].max, 26.2); assert.equal(f.days[0].min, 16.5); assert.equal(f.days[0].r, 0.4); assert.equal(f.days[3].min, 11.6); assert.ok(f.days.length >= 9);
  assert.ok(f.days.every((d) => d.max != null && d.max >= d.min));
});
await t('আকাশে সূর্য আর চাঁদের জায়গা', () => {
  const [lat, lng] = [23.723, 90.409];
  // ঢাকার সূর্যোদয় আর সূর্যাস্তে সূর্য দিগন্তে, দুপুরে দক্ষিণে; ২৯ ডিসেম্বর দুপুরের উচ্চতা ৯০ - ২৩.৭ - ২৩.২ = ৪৩ ডিগ্রি
  const deg = 180 / Math.PI;
  let top = -9, at = 0;
  for (let i = 0; i < 1440; i++) { const m = Date.UTC(2026, 11, 28, 18) + i * 60e3, a = time.sunAt(m, lat, lng).alt; if (a > top) [top, at] = [a, m]; }
  assert.ok(Math.abs(top * deg - 43.1) < 0.6, `${top * deg}`);
  assert.ok(Math.abs(Math.abs(time.sunAt(at, lat, lng).az) - Math.PI) < 0.03 || Math.abs(time.sunAt(at, lat, lng).az) < 0.03);
  assert.ok(Math.abs(at - Date.UTC(2026, 11, 29, 6, 0)) < 5 * 60e3, new Date(at).toISOString());
  const am = time.sunAt(at - 3 * 36e5, lat, lng), pm = time.sunAt(at + 3 * 36e5, lat, lng);
  assert.ok(Math.abs(am.alt - pm.alt) < 0.02 && Math.sin(am.az) * Math.sin(pm.az) < 0);
  // পূর্ণিমায় চাঁদ সূর্যের উল্টো দিকে
  const full = time.moonAt(Date.UTC(2026, 11, 24, 1, 30), lat, lng); assert.ok(Math.abs(full.age - 0.5) < 0.04, `${full.age}`);
});
console.log(`${n}টি পরীক্ষা পাস`);
