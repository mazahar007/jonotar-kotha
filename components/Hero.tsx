import Link from '@/components/ui/WarmLink';
import type { ReactNode } from 'react';
import { IconCheck, IconPin } from './icons';
import HomeStart from './HomeStart';
import { Ghat } from './HomeSection';
import SiteSearch from './ui/SiteSearch';
import { DEFAULT_SETTINGS, type SiteSettings } from '@/lib/settings';

/**
 * Top of the home page: what this is, one search box for the whole site, the two main actions,
 * then every service and the small 3D neighbourhood. All words come from admin → সেটিংস.
 */
export default function Hero({ settings, alert }: { settings?: SiteSettings; alert?: ReactNode }) {
  const s = settings ?? DEFAULT_SETTINGS;
  const pills = s.hero_pills.length > 0 ? s.hero_pills : DEFAULT_SETTINGS.hero_pills;
  return (
    <section className="hero-fullbleed relative ">
      <div className="relative mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-6 px-4 pb-10 pt-[104px] sm:pt-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)] lg:pt-[120px]">
        {/* above the services: the search results drop over them */}
        <div className="relative z-20 min-w-0 self-center">
          {alert}
          <div className="relative flex min-h-[216px] flex-col justify-end lg:min-h-0">
          {/* phones: the village stands beside the name */}
          <Ghat stop="hero" at={0.7} className="absolute -inset-x-4 bottom-11 top-0 lg:hidden" />
          <p className="relative flex max-w-[58%] flex-wrap items-center gap-x-2 text-sm lg:max-w-none font-semibold text-ink-soft">
            {s.hero_live && (
              <span className="inline-flex items-center gap-1.5 text-[color:var(--chip-green-tx)]">
                <span aria-hidden className="blink-dot h-2 w-2 rounded-full bg-emerald-500" />
                {s.hero_live}
              </span>
            )}
            <span className="max-[379px]:hidden">{s.hero_badge}</span>
          </p>
          <h1 className="relative mt-2 text-[2.05rem] font-bold leading-[var(--head-lh)] tracking-tight text-ink sm:text-5xl lg:text-[3.4rem]">
            <span className="block">{s.hero_line1}</span>
            {(s.hero_line2 || s.hero_line3) && (
              <span className="text-gradient block text-[1.45rem] max-[359px]:text-[1.2rem] sm:text-3xl lg:text-[2.6rem] lg:leading-[1.25]">
                {s.hero_line2} {s.hero_line3}
              </span>
            )}
          </h1>
          </div>
          <p className="mt-2.5 max-w-xl text-[15px] leading-relaxed text-ink-soft sm:text-lg">{s.hero_subtext}</p>
          <div className="mt-5 max-w-xl">
            <SiteSearch />
          </div>
          <div className="mt-4 grid max-w-xl grid-cols-2 gap-2.5 sm:gap-3">
            <Link href={s.hero_cta1_link || '/report'} className="flex min-h-14 items-center justify-center rounded-2xl bg-[#2563eb] px-3 text-center text-base font-bold text-white transition hover:bg-[#1d4ed8] active:scale-[0.98]">
              {s.hero_cta1_text}
            </Link>
            <Link href={s.hero_cta2_link || '/sos'} className="flex min-h-14 items-center justify-center rounded-2xl bg-[#dc2626] px-3 text-center text-base font-bold text-white transition hover:bg-[#b91c1c] active:scale-[0.98]">
              {s.hero_cta2_text}
            </Link>
          </div>
          <div className="mt-4 hidden flex-wrap gap-x-5 gap-y-1.5 text-sm font-medium text-ink-soft sm:flex">
            {(s.hero_place || s.hero_place_note) && (
              <span className="inline-flex items-center gap-1.5">
                <IconPin className="h-4 w-4 text-brand" />
                {[s.hero_place, s.hero_place_note].filter(Boolean).join(', ')}
              </span>
            )}
            {pills.map((t) => (
              <span key={t} className="inline-flex items-center gap-1.5">
                <IconCheck className="h-4 w-4 text-emerald-500" />
                {t}
              </span>
            ))}
          </div>
        </div>
        <HomeStart />
      </div>
    </section>
  );
}
