'use client';

import Link from './ui/WarmLink';
import { usePathname } from 'next/navigation';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { useNav } from '@/lib/use-nav';
import { IconGrid, IconHome, IconPin, IconSearch, IconUser } from './icons';
import BrandLogo, { BrandName } from './BrandLogo';
import { useHeaderArea } from '@/lib/header-area';
import NotificationBell from './NotificationBell';
import { useMember, type MemberSelfPayload } from '@/lib/member';
import ThemeToggle from './ThemeToggle';

// The menu lists come from admin → মেনু (lib/nav-menu.ts); DEFAULT_NAV until it loads.

const ServicesSheet = dynamic(() => import('./ServicesSheet'), { ssr: false });

/**
 * Phase 21d — floating glass header pill, now the SOLE desktop nav
 * (the old left sidebar was removed; its links moved here).
 * Primary links inline; search and "সব সেবা" open the whole menu with icons.
 * `overlay` (home page): fixed position so the hero background spans
 * the full viewport from the very top edge behind the pill.
 */
export default function Header({ overlay = false }: { overlay?: boolean }) {
  const pathname = usePathname();
  const [all, setAll] = useState(false);
  const nav = useNav();
  const shown = nav.filter((x) => x.visible);
  const NAV_LINKS = shown.filter((x) => x.place === 'main');
  const TABLET_LINKS = shown.filter((x) => x.tablet);
  // undefined = still checking; null = logged out; otherwise the member.
  const { member } = useMember();
  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(href + '/');

  return (
    <header
      className={
        overlay
          ? 'fixed inset-x-0 top-[var(--clock-h,0px)] z-50 px-3 pt-3 lg:px-6'
          : 'sticky top-[var(--clock-h,0px)] z-40 px-3 pt-3 lg:px-6'
      }
    >
      <nav className="glass menu-bar mx-auto flex max-w-7xl items-center justify-between gap-1 rounded-2xl px-3 py-2.5 sm:gap-2 sm:px-4 shadow-lg shadow-black/10">
        {/* logo + title */}
        <Link href="/" className="flex min-w-0 shrink-0 items-center gap-2.5">
          <BrandLogo className="h-10 w-10 shrink-0" />
          <span className={`min-w-0 sm:block ${member ? 'hidden' : ''}`}>
            <BrandName className="block truncate text-lg font-extrabold leading-tight text-ink" />
            <HeaderArea member={member} />
          </span>
        </Link>

        {/* phones: the empty space beside the logo — "আমার ড্যাশবোর্ড" when
            logged in, otherwise "হোম" (hidden while the login state loads) */}
        {/* phones: only a logged-in member gets this shortcut (to the dashboard); visitors have the bottom bar's হোম */}
        {member && (
          <Link
            href={member ? '/dashboard' : '/'}
            data-testid="header-mobile-shortcut"
            className={`flex min-h-10 min-w-0 flex-1 items-center gap-1.5 whitespace-nowrap rounded-xl px-1.5 text-[13px] font-bold max-[340px]:px-0 max-[340px]:text-xs transition sm:hidden ${
              isActive(member ? '/dashboard' : '/') ? 'bg-brand/10 text-brand' : 'text-ink hover:bg-overlay'
            }`}
          >
            {member ? (
              <>
                {member.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={member.avatar_url} alt="" className="hidden h-6 w-6 shrink-0 rounded-full object-cover min-[350px]:block" />
                ) : (
                  <span className="hidden h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand/15 text-[13px] font-bold text-brand min-[350px]:flex">{member.name.charAt(0)}</span>
                )}
                <span className="flex min-w-0 flex-col leading-tight">
                  <span>আমার ড্যাশবোর্ড</span>
                  <HeaderArea member={member} compact />
                </span>
              </>
            ) : (
              <>
                <IconHome className="h-5 w-5 shrink-0" />
                <span>হোম</span>
              </>
            )}
          </Link>
        )}

        {/* tablets (sm–lg): a few main links in the spare space — 2 on small
            tablets, 3 from md; the rest stay in the ☰ menu */}
        <div className="hidden min-w-0 flex-1 items-center justify-center gap-0.5 sm:flex lg:hidden" data-testid="header-tablet-links">
          {TABLET_LINKS.slice(0, 4).map((link, i) => {
            const active = isActive(link.href);
            return (
              <Link
                key={link.id}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`${i < 2 ? 'inline-flex' : 'hidden md:inline-flex'} min-h-11 items-center whitespace-nowrap rounded-lg px-2.5 text-sm font-semibold transition xl:px-3 ${
                  active ? 'bg-brand/15 text-ink' : 'text-ink-soft hover:bg-overlay hover:text-ink'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </div>

        {/* desktop nav (lg+): primary links + ☰ মেনু dropdown */}
        <div className="hidden min-w-0 items-center gap-0.5 lg:flex">
          {NAV_LINKS.map((link) => {
            const active = isActive(link.href);
            return (
              <Link
                key={link.id}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-lg px-2.5 text-sm font-semibold transition xl:px-3 ${
                  active
                    ? 'bg-brand/15 text-ink'
                    : 'text-ink-soft hover:bg-overlay hover:text-ink'
                }`}
              >
                {link.label}
              </Link>
            );
          })}

          <button type="button" onClick={() => setAll(true)} aria-haspopup="dialog" className="flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-semibold text-ink transition hover:bg-overlay">
            <IconGrid className="h-4 w-4" /> সব সেবা
          </button>
        </div>

        {/* right cluster */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <button type="button" onClick={() => setAll(true)} aria-label="খুঁজুন ও সব সেবা" title="খুঁজুন" aria-haspopup="dialog" className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-soft transition hover:bg-overlay hover:text-ink" data-testid="header-search">
            <IconSearch className="h-[22px] w-[22px]" />
          </button>
          {member === null && (
            <>
              <Link
                href="/signin"
                className="hidden min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-ink-soft transition hover:bg-overlay hover:text-ink sm:inline-flex"
              >
                লগইন
              </Link>
              <Link
                href="/register?returnTo=/dashboard"
                className="chip-violet hidden min-h-11 items-center gap-1 rounded-xl px-3 text-sm font-semibold sm:inline-flex"
              >
                <IconUser className="h-3.5 w-3.5" />
                সদস্য হোন
              </Link>
            </>
          )}
          {member && (
            <Link
              href="/dashboard"
              aria-label="আমার ড্যাশবোর্ড"
              title="আমার ড্যাশবোর্ড"
              className="chip-violet hidden min-h-11 max-w-[10rem] items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold sm:inline-flex"
            >
              {member.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={member.avatar_url} alt="" className="h-6 w-6 shrink-0 rounded-full object-cover" />
              ) : (
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand/25 text-[13px] font-bold">{member.name.charAt(0)}</span>
              )}
              <span className="truncate">ড্যাশবোর্ড</span>
            </Link>
          )}
          <ThemeToggle />
          <NotificationBell />
          <Link
            href="/report"
            className="btn-gradient hidden min-h-11 items-center rounded-xl px-5 text-sm font-semibold text-white md:inline-flex"
          >
            রিপোর্ট করুন
          </Link>
        </div>
      </nav>
      {all && <ServicesSheet onClose={() => setAll(false)} />}
    </header>
  );
}

/**
 * The logged-in member's বর্তমান এলাকা (just the place name, with a pin) — the উপজেলা when it is filled in, else the জেলা.
 * Nothing for visitors, or when the member switched it off in their profile.
 * `compact` is the phone version (a little smaller, under "আমার ড্যাশবোর্ড").
 */
function HeaderArea({ member, compact = false }: { member: MemberSelfPayload | null | undefined; compact?: boolean }) {
  const on = useHeaderArea();
  const place = member?.current_place ?? '';
  if (!member || !on || !place) return null;
  return (
    <span
      className={`flex min-w-0 items-center gap-1 leading-tight text-ink-soft ${compact ? 'text-[10.5px] font-semibold' : 'mt-0.5 max-w-[16rem] text-[13px]'}`}
      data-testid={compact ? 'header-area-mobile' : 'header-area'}
      title={place}
    >
      <IconPin className="h-3 w-3 shrink-0" />
      <span className="truncate">{place}</span>
    </span>
  );
}
