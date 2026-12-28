'use client';

import dynamic from 'next/dynamic';
import { useMemo, useState } from 'react';
import HomeTown from './HomeTown';
import ServiceTile, { Tile } from './ui/ServiceTile';
import { IconGrid } from './icons';
import { homeOrder, servicesFrom } from '@/lib/services-catalog';
import { useNav } from '@/lib/use-nav';

const ServicesSheet = dynamic(() => import('./ServicesSheet'), { ssr: false });

/** Every service as an icon, in reach of a thumb: 7 on phones, 11 on tablets, all on wide screens. */
export default function HomeStart() {
  const nav = useNav();
  const list = useMemo(() => homeOrder(servicesFrom(nav)).filter((s) => s.href !== '/sos'), [nav]);
  const [all, setAll] = useState(false);
  return (
    <>
      <nav aria-label="সেবা" className="jk-card order-2 grid grid-cols-4 gap-x-1 gap-y-1.5 p-2.5 sm:grid-cols-6 sm:p-4 lg:order-3 lg:col-span-2 lg:grid-cols-8" data-testid="home-services">
        {list.slice(0, 15).map((s, i) => (
          <div key={s.href} className={i < 7 ? '' : i < 11 ? 'hidden sm:block' : 'hidden lg:block'}>
            <ServiceTile s={s} />
          </div>
        ))}
        <button type="button" onClick={() => setAll(true)} aria-haspopup="dialog" className="flex min-w-0 flex-col items-center gap-2 rounded-2xl px-1 py-2.5 text-center transition hover:bg-overlay active:scale-95">
          <Tile tone="slate" size="lg">
            <IconGrid className="h-7 w-7" />
          </Tile>
          <span className="text-[13px] font-semibold leading-tight text-ink">সব সেবা</span>
        </button>
      </nav>
      <HomeTown services={list} className="order-3 min-w-0 self-center lg:order-2" />
      {all && <ServicesSheet onClose={() => setAll(false)} />}
    </>
  );
}
