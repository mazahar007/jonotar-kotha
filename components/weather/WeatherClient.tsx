'use client';

import dynamic from 'next/dynamic';
import { AirBlock, SunMoon } from './AirSun';
import Alerts from './Alerts';
import CountryMap from './CountryMap';
import Days from './Days';
import { Farm, Guide, Heeds, SeaBlock, Sources, Tips } from './Extras';
import Hours from './Hours';
import LiveBar from './LiveBar';
import NowCard from './NowCard';
import PlaceBar from './PlaceBar';
import Satellite from './Satellite';
import { Bone, Fail } from './ui';
import { useAir, useAlerts, useForecast, useNow, usePlace } from './useWeather';
import './weather.css';

const Sky3D = dynamic(() => import('./Sky3D'), { ssr: false, loading: () => <Bone className="h-[28rem] rounded-3xl" /> });

/** এই পাতার থ্রিডি দৃশ্যগুলো, তারপর বাকি অংশ */
const VIEWS: [string, string, string][] = [
  ['sky3d', '🏡', 'আকাশ'],
  ['map', '🗺️', '৬৪ জেলা'],
  ['days', '📈', '১০ দিন'],
  ['sun', '🌅', 'সূর্য ও চাঁদ'],
  ['air', '🌫️', 'ধুলা'],
  ['sea', '🌊', 'ঢেউ'],
];
const JUMP = [
  ['hours', 'ঘণ্টায় ঘণ্টায়'],
  ['satellite', 'মেঘের ছবি'],
  ['farm', 'কৃষি'],
  ['signals', 'সংকেত'],
];

export default function WeatherClient() {
  const now = useNow();
  const { ready, place, favs, guessed, pick, toggleFav } = usePlace();
  const wx = useForecast(place, ready);
  const air = useAir(place, ready);
  const alerts = useAlerts(now);
  const f = wx.data;

  const go = (e: React.MouseEvent, id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  return (
    <div className="wx mt-3 space-y-4 sm:space-y-6" data-testid="weather">
      <PlaceBar place={place} favs={favs} guessed={guessed} pick={pick} toggleFav={toggleFav} />
      <nav className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label="থ্রিডি দৃশ্য" data-testid="wx-views">
        {VIEWS.filter(([id]) => f || !['sky3d', 'days', 'sun'].includes(id)).map(([id, icon, t]) => (
          <a key={id} href={`#${id}`} onClick={(e) => go(e, id)} className="jk-card inline-flex min-h-11 shrink-0 items-center gap-1.5 px-3.5 text-sm font-bold text-ink">
            <span aria-hidden>{icon}</span> {t}
          </a>
        ))}
      </nav>
      {/* সতর্কতা চালু থাকলে সবার আগে */}
      {alerts.live.length > 0 && <Alerts st={alerts} place={place} now={now} reload={alerts.reload} />}
      {f ? <Sky3D key={`s_${place.id}`} f={f} place={place} now={now} /> : !wx.failed && <Bone className="h-[28rem] rounded-3xl" />}

      {alerts.live.length === 0 && <Alerts st={alerts} place={place} now={now} reload={alerts.reload} />}
      {(f || alerts.at) && <LiveBar at={f?.fetched ?? alerts.at!} old={!f || wx.old} busy={wx.busy} now={now} />}

      {f ? (
        <NowCard place={place} f={f} air={air.data} now={now} old={wx.old} />
      ) : wx.failed ? (
        <div id="now" className="wx-anchor rounded-3xl border border-line bg-surface p-5" data-testid="wx-down">
          <h2 className="mb-3 text-xl font-bold text-ink">{place.name}</h2>
          <Fail text="আবহাওয়ার তথ্য এখন আনা যাচ্ছে না। আপনার ইন্টারনেট দেখুন। ইন্টারনেট ঠিক থাকলে দুটি উৎসই হয়তো কিছুক্ষণ বন্ধ, একটু পর আবার চেষ্টা করুন।" onRetry={wx.reload} />
        </div>
      ) : (
        <div id="now" className="wx-anchor space-y-3" aria-label="আবহাওয়া আনা হচ্ছে">
          <Bone className="h-80 rounded-3xl" />
          <Bone className="h-20" />
        </div>
      )}


      <CountryMap place={place} live={alerts.live} now={now} pick={pick} />
      {f && <Days f={f} place={place} />}
      <nav className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4" aria-label="এই পাতার বাকি অংশ">
        {JUMP.filter(([id]) => f || !['hours', 'farm'].includes(id)).map(([id, t]) => (
          <a key={id} href={`#${id}`} onClick={(e) => go(e, id)} className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-line bg-surface px-4 text-sm font-bold text-ink transition hover:border-line-strong hover:bg-overlay">
            {t}
          </a>
        ))}
      </nav>

      {f && (
        <>
          <Heeds f={f} air={air.data} />
          <Tips f={f} air={air.data} warned={alerts.live.some((a) => !a.districts || a.districts.includes(place.d))} />
          <Hours key={place.id} f={f} />
        </>
      )}
      <Satellite now={now} />
      <div className="grid items-start gap-5 sm:gap-6 lg:grid-cols-2">
        <AirBlock air={air.data} failed={air.failed} old={air.old} now={now} reload={air.reload} />
        {f && <SunMoon f={f} place={place} now={now} />}
      </div>
      <div className="grid items-start gap-5 sm:gap-6 lg:grid-cols-2">
        {f && <Farm f={f} />}
        <SeaBlock now={now} />
      </div>
      <Guide />
      <Sources />
    </div>
  );
}
