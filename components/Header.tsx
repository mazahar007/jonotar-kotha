'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { IconHome, IconPin, IconUser } from './icons';
import BrandLogo, { BrandName } from './BrandLogo';
import { useHeaderArea } from '@/lib/header-area';
import NotificationBell from './NotificationBell';
import { useMember, type MemberSelfPayload } from '@/lib/member';
import ThemeToggle from './ThemeToggle';

/** Primary desktop nav links (moved from the removed desktop sidebar). */
const NAV_LINKS = [
  { label: 'হোম', href: '/' },
  { label: 'রিপোর্ট', href: '/reports' },
  { label: 'রোড', href: '/roads' },
  { label: 'রক্তদাতা', href: '/blood' },
  { label: 'স্বাস্থ্য', href: '/health' },
  { label: 'বাজারদর', href: '/bazar' },
  { label: 'জরিপ', href: '/surveys' },
  { label: 'SOS', href: '/sos' },
];

/** Shown in the header on tablets (first two always, third from md). */
const TABLET_LINKS = [
  { label: 'রিপোর্ট', href: '/reports' },
  { label: 'স্বাস্থ্য', href: '/health' },
  { label: 'বাজারদর', href: '/bazar' },
];

/**
 * Phase 21ah — links hidden from the MOBILE hamburger menu only
 * (user: "শুধু মোবাইল ভিউ এর জন্যে মেনু থেকে এই ৩টা অপশন বাদ দেও।
 * শুধু মোবাইল ভিউ। ওয়েবে থাকবে।"). These already live in the mobile
 * bottom nav, so the hamburger would just duplicate them.
 */
const MOBILE_MENU_HIDDEN = new Set(['/blood', '/sos', '/map']);

/** Secondary links inside the ☰ মেনু dropdown (moved from the removed sidebar). */
const MENU_LINKS = [
  { label: 'সোশ্যাল লাইভ', href: '/social' },
  { label: 'ম্যাপ', href: '/map' },
  { label: 'ভ্রমণ', href: '/travel' },
  { label: 'পরিবার', href: '/family' },
  { label: 'আমার এলাকার মানুষ', href: '/amar-elaka' },
  { label: 'প্রমাণ লকার', href: '/locker' },
];

function ChevronDown({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2.5}
      aria-hidden
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
    </svg>
  );
}

/**
 * Phase 21d — floating glass header pill, now the SOLE desktop nav
 * (the old left sidebar was removed; its links moved here).
 * Primary links inline + "☰ মেনু" dropdown for the rest.
 * `overlay` (home page): fixed position so the hero background spans
 * the full viewport from the very top edge behind the pill.
 */
export default function Header({ overlay = false }: { overlay?: boolean }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  // tapping anywhere outside the open ☰ dropdown (or pressing Esc) closes it
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: Event) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);
  // undefined = still checking; null = logged out; otherwise the member.
  const { member } = useMember();
  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(href + '/');

  return (
    <header
      className={
        overlay
          ? 'fixed inset-x-0 top-0 z-50 px-3 pt-3 lg:px-6'
          : 'sticky top-0 z-40 px-3 pt-3 lg:px-6'
      }
    >
      <nav className="glass menu-bar mx-auto flex max-w-7xl items-center justify-between gap-1 rounded-2xl px-3 py-2.5 sm:gap-2 sm:px-4 shadow-lg shadow-black/10">
        {/* logo + title */}
        <Link href="/" className="flex min-w-0 shrink-0 items-center gap-2.5">
          <BrandLogo className="h-10 w-10 shrink-0" />
          <span className="hidden min-w-0 sm:block">
            <BrandName className="block truncate text-lg font-extrabold leading-tight text-ink" />
            <HeaderArea member={member} />
          </span>
        </Link>

        {/* phones: the empty space beside the logo — "আমার ড্যাশবোর্ড" when
            logged in, otherwise "হোম" (hidden while the login state loads) */}
        {member !== undefined && (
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
                  <span className="hidden h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand/15 text-xs font-bold text-brand min-[350px]:flex">{member.name.charAt(0)}</span>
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
          {TABLET_LINKS.map((link, i) => {
            const active = isActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`${i < 2 ? 'inline-flex' : 'hidden md:inline-flex'} whitespace-nowrap rounded-lg px-3 py-2 text-[13px] font-semibold transition ${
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
                key={link.href}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`whitespace-nowrap rounded-lg px-3 py-2 text-[13px] font-semibold transition ${
                  active
                    ? 'bg-brand/15 text-ink'
                    : 'text-ink-soft hover:bg-overlay hover:text-ink'
                }`}
              >
                {link.label}
              </Link>
            );
          })}

          {/* ☰ মেনু dropdown */}
          <div className="group relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-label="আরও মেনু"
              className="flex items-center gap-1 whitespace-nowrap rounded-lg px-3 py-2 text-[13px] font-semibold text-ink transition hover:bg-overlay"
            >
              <span aria-hidden>☰</span> মেনু
              <ChevronDown className="h-3.5 w-3.5 transition-transform group-hover:rotate-180" />
            </button>
            <div className="invisible absolute right-0 top-full z-50 pt-2 opacity-0 transition-all duration-150 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
              <div role="menu" className="menu-dropdown w-60 rounded-2xl p-2 shadow-xl shadow-black/40">
                {MENU_LINKS.map((link) => {
                  const active = isActive(link.href);
                  return (
                    <Link
                      key={link.href}
                      role="menuitem"
                      href={link.href}
                      className={`flex min-h-11 items-center rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                        active
                          ? 'bg-brand/15 text-ink'
                          : 'text-ink-soft hover:bg-overlay hover:text-ink'
                      }`}
                    >
                      {link.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* right cluster */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          {/* mobile hamburger menu (Phase 21u, user: "মেনু টা হেডারে এড করে দাও") */}
          <div ref={menuRef} className="relative lg:hidden">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-label="মেনু"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-soft transition hover:bg-overlay hover:text-ink"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
            {menuOpen && (
              <div className="menu-dropdown absolute right-0 top-full z-50 mt-2 w-60 rounded-2xl p-2 shadow-xl shadow-black/40">
                {member === null && (
                  <div className="mb-2 grid grid-cols-2 gap-2 border-b border-line pb-2">
                    <Link href="/signin" onClick={() => setMenuOpen(false)} className="flex min-h-11 items-center justify-center rounded-xl bg-overlay text-sm font-bold text-ink">
                      লগইন
                    </Link>
                    <Link href="/register?returnTo=/dashboard" onClick={() => setMenuOpen(false)} className="btn-gradient flex min-h-11 items-center justify-center rounded-xl text-sm font-bold text-white">
                      সদস্য হোন
                    </Link>
                  </div>
                )}
                {[...NAV_LINKS, ...MENU_LINKS]
                  .filter((link) => !MOBILE_MENU_HIDDEN.has(link.href))
                  // guests already have হোম in the header; members start at হোম here
                  .filter((link) => !(member === null && link.href === '/'))
                  .map((link) => {
                  const active = isActive(link.href);
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setMenuOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex min-h-11 items-center rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                        active
                          ? 'bg-brand/15 text-ink'
                          : 'text-ink-soft hover:bg-overlay hover:text-ink'
                      }`}
                    >
                      {link.label}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
          {member === null && (
            <>
              <Link
                href="/signin"
                className="hidden min-h-10 items-center rounded-xl px-3 text-sm font-semibold text-ink-soft transition hover:bg-overlay hover:text-ink sm:inline-flex"
              >
                লগইন
              </Link>
              <Link
                href="/register?returnTo=/dashboard"
                className="chip-violet hidden min-h-10 items-center gap-1 rounded-xl px-3 text-sm font-semibold sm:inline-flex"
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
              className="chip-violet hidden min-h-10 max-w-[10rem] items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold sm:inline-flex"
            >
              {member.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={member.avatar_url} alt="" className="h-6 w-6 shrink-0 rounded-full object-cover" />
              ) : (
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand/25 text-xs font-bold">{member.name.charAt(0)}</span>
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
    </header>
  );
}

/**
 * The logged-in member's নিজ ও বর্তমান এলাকা — only the উপজেলা when it is filled in, else the জেলা.
 * Nothing for visitors, or when the member switched it off in their profile.
 * `compact` = one short line (phones); otherwise one row per area.
 */
function HeaderArea({ member, compact = false }: { member: MemberSelfPayload | null | undefined; compact?: boolean }) {
  const on = useHeaderArea();
  if (!member || !on) return null;
  const home = member.home_place ?? '';
  const current = member.current_place ?? '';
  if (!home && !current) return null;
  const same = home === current || !current || !home;
  const rows: [string, string][] = same ? [[home && current ? 'নিজ ও বর্তমান' : home ? 'নিজ' : 'এখন', home || current]] : [['নিজ', home], ['এখন', current]];
  if (compact) {
    return (
      <span className="flex min-w-0 flex-col gap-px text-[10.5px] font-semibold leading-tight text-ink-soft" data-testid="header-area-mobile" title={rows.map(([l, n]) => `${l}: ${n}`).join(' · ')}>
        {rows.map(([label, name]) => (
          <span key={label} className="flex min-w-0 items-center gap-1">
            <IconPin className="h-3 w-3 shrink-0" />
            {!same && <span className="shrink-0 font-bold text-ink">{label}:</span>}
            <span className="truncate">{name}</span>
          </span>
        ))}
      </span>
    );
  }
  return (
    <span className="mt-0.5 block max-w-[16rem] space-y-px" data-testid="header-area">
      {rows.map(([label, name]) => (
        <span key={label} className="flex items-center gap-1 text-[11px] leading-tight text-ink-soft" title={`${label}: ${name}`}>
          <IconPin className="h-3 w-3 shrink-0" />
          <span className="shrink-0 font-bold text-ink">{label}:</span>
          <span className="truncate">{name}</span>
        </span>
      ))}
    </span>
  );
}
