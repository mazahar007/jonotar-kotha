'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import WarmLink from './ui/WarmLink';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { IconDroplet, IconGrid, IconHome, IconUser } from './icons';

const ServicesSheet = dynamic(() => import('./ServicesSheet'), { ssr: false });

const LEFT = [{ href: '/', label: 'হোম', Icon: IconHome }];
const RIGHT = [
  { href: '/blood', label: 'রক্ত', Icon: IconDroplet },
  { href: '/dashboard', label: 'প্রোফাইল', Icon: IconUser },
];

/** Phones and tablets: home, every service, SOS, blood, profile. "সব সেবা" opens the whole site from any page. */
export default function BottomNav() {
  const pathname = usePathname();
  // The tab that was just tapped, highlighted at once while its page loads.
  const [pending, setPending] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  useEffect(() => setPending(null), [pathname]);
  // Fixed to the bottom of the screen; the body gets matching bottom padding.
  useEffect(() => {
    document.body.classList.add('has-bottom-nav');
    return () => document.body.classList.remove('has-bottom-nav');
  }, []);
  const tab = ({ href, label, Icon }: (typeof RIGHT)[number]) => {
    const on = (pending ?? pathname) === href;
    return (
      <WarmLink key={href} href={href} onClick={() => pathname !== href && setPending(href)} aria-busy={pending === href || undefined} aria-current={on ? 'page' : undefined} className="min-w-0 flex-1">
        <Face on={on} label={label}>
          {pending === href ? <span className="h-6 w-6 animate-spin rounded-full border-[3px] border-brand border-t-transparent" /> : <Icon className="h-6 w-6" />}
        </Face>
      </WarmLink>
    );
  };
  return (
    <>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_30px_-20px_rgba(0,0,0,0.5)] backdrop-blur-xl lg:hidden" aria-label="মূল মেনু">
        <div className="mx-auto flex max-w-lg items-center px-1.5 py-1.5">
          {LEFT.map(tab)}
          <button type="button" onClick={() => setAll(true)} aria-haspopup="dialog" className="min-w-0 flex-1" data-testid="nav-all">
            <Face on={all} label="সব সেবা">
              <IconGrid className="h-6 w-6" />
            </Face>
          </button>
          <Link href="/sos" aria-label="জরুরি SOS" className="btn-danger mx-1 -mt-6 flex h-[62px] w-[62px] shrink-0 items-center justify-center rounded-full text-[17px] font-bold ring-[5px] ring-[color:var(--surface)] transition active:scale-95">
            SOS
          </Link>
          {RIGHT.map(tab)}
        </div>
      </nav>
      {all && <ServicesSheet onClose={() => setAll(false)} />}
    </>
  );
}

function Face({ on, label, children }: { on: boolean; label: string; children: ReactNode }) {
  return (
    <span className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-[13px] transition active:scale-95 ${on ? 'font-bold text-ink' : 'font-semibold text-ink-soft'}`}>
      <span className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${on ? 'bg-brand/20 text-[color:var(--chip-blue-tx)]' : ''}`}>{children}</span>
      <span className="max-w-full truncate leading-tight">{label}</span>
    </span>
  );
}
