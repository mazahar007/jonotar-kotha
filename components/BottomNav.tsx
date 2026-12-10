'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { IconDroplet, IconHome, IconMap, IconUser } from './icons';

const tabs = [
  { href: '/', label: 'হোম', Icon: IconHome },
  { href: '/map', label: 'ম্যাপ', Icon: IconMap },
  { href: '/blood', label: 'রক্ত', Icon: IconDroplet },
  { href: '/dashboard', label: 'প্রোফাইল', Icon: IconUser },
];

export default function BottomNav() {
  const pathname = usePathname();
  // The tab that was just tapped, highlighted at once while its page loads.
  const [pending, setPending] = useState<string | null>(null);
  useEffect(() => setPending(null), [pathname]);
  // Fixed to the bottom of the screen on phones (it used to be sticky and
  // scrolled away above the footer); the body gets matching bottom padding.
  useEffect(() => {
    document.body.classList.add('has-bottom-nav');
    return () => document.body.classList.remove('has-bottom-nav');
  }, []);
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur-xl lg:hidden" aria-label="মূল মেনু">
      <div className="relative mx-auto flex max-w-md items-end justify-around px-2 pb-[env(safe-area-inset-bottom)] pt-1">
        {tabs.slice(0, 2).map(({ href, label, Icon }) => (
          <Tab key={href} href={href} label={label} Icon={Icon} active={(pending ?? pathname) === href} loading={pending === href} onTap={() => pathname !== href && setPending(href)} />
        ))}
        {/* Center SOS action */}
        <Link
          href="/sos"
          aria-label="জরুরি SOS"
          className="sos-pulse -mt-9 flex h-16 w-16 flex-col items-center justify-center rounded-full btn-danger text-[11px] font-bold text-white"
        >
          <span className="text-lg font-bold leading-none">SOS</span>
        </Link>
        {tabs.slice(2).map(({ href, label, Icon }) => (
          <Tab key={href} href={href} label={label} Icon={Icon} active={(pending ?? pathname) === href} loading={pending === href} onTap={() => pathname !== href && setPending(href)} />
        ))}
      </div>
    </nav>
  );
}

function Tab({
  href,
  label,
  Icon,
  active,
  loading = false,
  onTap,
}: {
  href: string;
  label: string;
  Icon: (p: { className?: string }) => React.ReactNode;
  active: boolean;
  loading?: boolean;
  onTap?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onTap}
      aria-busy={loading || undefined}
      className={`relative flex min-h-[56px] w-16 flex-col items-center justify-center gap-1 rounded-xl py-2 text-xs transition active:scale-90 active:bg-overlay ${
        active ? 'font-bold text-brand' : 'font-semibold text-ink-soft'
      }`}
    >
      {loading && (
        <span aria-hidden className="absolute right-2 top-1.5 h-3 w-3 animate-spin rounded-full border-2 border-brand border-t-transparent" />
      )}
      {active && (
        <span className="absolute inset-x-3 top-0 h-[3px] rounded-full bg-brand" aria-hidden />
      )}
      <Icon className="h-7 w-7" />
      {label}
    </Link>
  );
}
