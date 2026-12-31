'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

/** Which scene of the home river stands beside a page's name. */
const SCENE: [string, string][] = [
  ['/health', 'services'], ['/bazar', 'bazar'], ['/roads', 'roads'], ['/reports', 'reports'], ['/report', 'reports'], ['/jobs', 'jobs'], ['/agro', 'agro'],
  ['/travel', 'travel'], ['/weather', 'weather'], ['/map', 'map'], ['/guide', 'guide'], ['/lost-found', 'lost'], ['/rent', 'rent'], ['/tuition', 'rent'], ['/blood', 'services'], ['/surveys', 'survey'], ['/social', 'social'], ['/broadcasts', 'emergency'], ['/notifications', 'social'],
  ['/locker', 'safety'], ['/family', 'people'], ['/amar-elaka', 'people'], ['/m', 'people'], ['/dashboard', 'custom'], ['/profile', 'custom'], ['/signin', 'hero'], ['/register', 'hero'],
];
const sceneOf = (p: string) => SCENE.find(([k]) => p === k || p.startsWith(k + '/'))?.[1];

/** Every public page lies on the same land as the home page; the admin panel keeps its own plain look. */
export function LandShell({ children }: { children: ReactNode }) {
  const p = usePathname() || '/';
  const plain = p === '/login' || p.startsWith('/admin');
  return <div className={`min-h-dvh w-full bg-cream ${plain ? '' : 'jk-land'}`}>{children}</div>;
}

/**
 * The bend of the river at the top of an inner page, with that section's place on the bank.
 * One small still picture (4 to 14 KB), no 3D code: inner pages open as fast as before.
 */
export function PageBank() {
  const scene = sceneOf(usePathname() || '');
  return (
    <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 -z-10 h-[260px] w-screen -translate-x-1/2 overflow-hidden sm:h-[300px]" style={{ maskImage: 'linear-gradient(#000 72%, transparent)', WebkitMaskImage: 'linear-gradient(#000 72%, transparent)' }}>
      <svg viewBox="0 0 400 260" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <path d="M150-10C130 40 205 70 250 105S300 200 270 270H306C338 200 330 140 285 100S180 40 196-10Z" style={{ fill: 'var(--bank)' }} />
        <path d="M155-10C136 40 210 68 255 103S305 200 275 270H301C332 200 324 142 280 103S175 40 191-10Z" style={{ fill: 'var(--water)' }} />
      </svg>
      {scene && (
        <div className="absolute right-1 top-[64px] w-[168px] sm:right-[max(1rem,calc(50vw-38rem))] sm:top-[58px] sm:w-[330px]">
          {['light', 'dark'].map((t) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={t} src={`/home/river/${scene}-${t}.webp`} alt="" width={476} height={306} loading="lazy" decoding="async" className={`h-auto w-full ${t === 'light' ? '[.dark_&]:hidden' : 'hidden [.dark_&]:block'}`} />
          ))}
        </div>
      )}
    </div>
  );
}
