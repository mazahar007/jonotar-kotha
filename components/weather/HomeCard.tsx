'use client';

import Link from '@/components/ui/WarmLink';
import { bnNum, timeAgoBn } from '@/lib/time';
import { dayName } from '@/lib/weather/time';
import { aqiBand, deg, rainLine, sky } from '@/lib/weather/words';
import { IconChevronRight } from '../icons';
import { SkyFx } from './NowCard';
import { useAir, useAlerts, useForecast, useNow, usePlace } from './useWeather';
import './weather.css';

export default function HomeCard() {
  const now = useNow();
  const { ready, place } = usePlace();
  const wx = useForecast(place, ready);
  const air = useAir(place, ready);
  const al = useAlerts(now);
  const f = wx.data;
  const mine = al.live.find((a) => a.districts?.includes(place.d)) ?? al.live[0];
  const s = f ? sky(f.now.code, f.now.day) : null;
  return (
    <div className="wx space-y-3">
      {mine && (
        <Link href="/weather#alerts" data-tone="red" className="wx-tone flex min-h-14 items-center gap-3 rounded-2xl border px-4 py-3 text-sm text-ink" data-testid="home-weather-alert">
          <span className="text-xl" aria-hidden>
            ⚠️
          </span>
          <span className="min-w-0 flex-1">
            <b className="wx-tone-tx block text-xs">সরকারি সতর্কতা, আবহাওয়া অধিদপ্তর{al.state === 'down' && al.at ? ` (দেখা হয়েছে ${timeAgoBn(new Date(al.at).toISOString(), now)})` : ''}</b>
            <b lang={mine.lang} className="block leading-snug">
              {mine.headline}
            </b>
          </span>
          <IconChevronRight className="h-5 w-5 shrink-0" />
        </Link>
      )}
      {f && s ? (
        <Link href="/weather" className="grid overflow-hidden rounded-3xl border border-line bg-surface lg:grid-cols-[1.2fr_1fr]">
          <div className="wx-sky relative overflow-hidden p-5 sm:p-7" data-sky={s.kind} data-day={f.now.day ? 1 : 0}>
            <SkyFx kind={s.kind} day={f.now.day} />
            <p className="text-lg font-bold">{place.name}</p>
            <p className="mt-3 flex items-center gap-4">
              <span className="text-5xl" aria-hidden>
                {s.icon}
              </span>
              <b className="text-6xl leading-none">{deg(f.now.t)}</b>
              <span className="leading-relaxed">
                <b className="block text-lg">{s.text}</b>
                {f.now.feels != null && <span className="text-sm text-white/90">গায়ে লাগছে {deg(f.now.feels)}</span>}
              </span>
            </p>
            <p className="mt-4 text-[15px] font-semibold leading-relaxed">{rainLine(f)}</p>
            <p className="mt-2 text-xs text-white/85">
              {wx.old ? 'আগের তথ্য, ' : ''}
              {timeAgoBn(new Date(f.fetched).toISOString(), now)}, উৎস {f.src === 'open-meteo' ? 'Open-Meteo' : 'MET Norway'}
              {air.data?.aqi != null ? `, বাতাসের মান ${bnNum(air.data.aqi)} (${aqiBand(air.data.aqi).name})` : ''}
            </p>
          </div>
          <ul className="grid grid-cols-4 items-center gap-2 p-4 text-center">
            {f.days.slice(f.src === 'met-no' ? 1 : 0).slice(0, 4).map((d) => (
              <li key={d.at}>
                <b className="block truncate text-sm text-ink">{dayName(d.at, f.asOf).replace('বার', '')}</b>
                <span className="my-1 block text-3xl" role="img" aria-label={sky(d.code).text}>
                  {sky(d.code).icon}
                </span>
                <b className="block text-ink">{deg(d.max)}</b>
                <span className="block text-sm text-ink-soft">{deg(d.min)}</span>
              </li>
            ))}
          </ul>
        </Link>
      ) : wx.failed ? (
        <Link href="/weather" className="block rounded-3xl jk-solid border border-line p-6 text-center text-sm text-ink-soft">
          আবহাওয়ার তথ্য এখন আনা যাচ্ছে না। <b className="text-brand">আবহাওয়ার পাতা খুলুন</b>
        </Link>
      ) : (
        <div className="h-60 animate-pulse rounded-3xl bg-overlay" />
      )}
    </div>
  );
}
