'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import Sheet from './ui/Sheet';
import SiteSearch from './ui/SiteSearch';
import ServiceTile from './ui/ServiceTile';
import { homeOrder, servicesFrom } from '@/lib/services-catalog';
import { useNav } from '@/lib/use-nav';
import { useMember } from '@/lib/member';

/** Every part of the site in one place: search on top, then the whole menu with icons. */
export default function ServicesSheet({ onClose }: { onClose: () => void }) {
  const nav = useNav();
  const pathname = usePathname();
  const { member } = useMember();
  const list = homeOrder(servicesFrom(nav));
  const [searching, setSearching] = useState(false);
  return (
    <Sheet title="সব সেবা" onClose={onClose} wide testId="services-sheet">
      <div onInput={(e) => setSearching((e.target as HTMLInputElement).value.trim() !== '')} onClick={(e) => (e.target as HTMLElement).closest('[aria-label="লেখা মুছুন"]') && setSearching(false)}>
        <SiteSearch inline onGo={onClose} />
      </div>
      {!searching && (
        <>
          <nav aria-label="সব সেবা" className="-mx-2 mt-3 grid grid-cols-[minmax(0,1fr)] gap-0.5 min-[430px]:grid-cols-2 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((s) => (
              <ServiceTile key={s.href} s={s} variant="row" onClick={onClose} active={pathname === s.href} />
            ))}
          </nav>
          {member === null && (
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-4">
              <Link href="/signin" onClick={onClose} className="btn-ghost flex min-h-12 items-center justify-center rounded-2xl text-[15px] font-bold">
                লগইন
              </Link>
              <Link href="/register?returnTo=/dashboard" onClick={onClose} className="btn-gradient flex min-h-12 items-center justify-center rounded-2xl text-[15px] font-bold">
                সদস্য হোন
              </Link>
            </div>
          )}
        </>
      )}
    </Sheet>
  );
}
