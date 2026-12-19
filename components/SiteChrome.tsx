'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { DEFAULT_SETTINGS, type EmergencyNumber } from '@/lib/settings';
import Header from './Header';
import BackBar from './BackBar';
import SiteFooter from './SiteFooter';

/**
 * Phase 29 — one shared frame for every inner page (user: "বাকি ফিচারগুলো
 * ঠিক করো ডিজাইন সহ"): the sticky header, the home page's soft colour orbs
 * and the site footer, added once in the root layout by route instead of
 * per page. Home builds its own (overlay header + footer screen); the
 * emergency, full-screen and admin screens stay bare.
 */
const BARE = ['/sos', '/admin', '/login', '/offline'];

function isInner(pathname: string | null): boolean {
  if (!pathname || pathname === '/') return false;
  return !BARE.some((p) => pathname === p || pathname.startsWith(p + '/'));
}

export function SiteHeaderAuto() {
  const pathname = usePathname();
  if (!isInner(pathname)) return null;
  return (
    <>
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 -z-10 h-[640px] w-screen -translate-x-1/2 overflow-hidden">
        <div className="absolute -left-40 -top-40 h-[480px] w-[480px] rounded-full bg-brand/10 blur-[120px]" />
        <div className="absolute -right-40 top-10 h-[420px] w-[420px] rounded-full bg-brand-dark/10 blur-[120px]" />
      </div>
      <Header />
      <BackBar />
    </>
  );
}

export function SiteFooterAuto() {
  const pathname = usePathname();
  const [siteName, setSiteName] = useState(DEFAULT_SETTINGS.site_name);
  const [numbers, setNumbers] = useState<EmergencyNumber[]>(DEFAULT_SETTINGS.emergency_numbers);
  const [footerText, setFooterText] = useState(DEFAULT_SETTINGS.footer_text);
  const [blurb, setBlurb] = useState(DEFAULT_SETTINGS.footer_blurb);
  const show = isInner(pathname);

  useEffect(() => {
    if (!show) return;
    let alive = true;
    fetch('/api/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (!alive || !s) return;
        if (typeof s.site_name === 'string' && s.site_name) setSiteName(s.site_name);
        if (typeof s.footer_text === 'string' && s.footer_text) setFooterText(s.footer_text);
        if (typeof s.footer_blurb === 'string' && s.footer_blurb) setBlurb(s.footer_blurb);
        if (Array.isArray(s.emergency_numbers) && s.emergency_numbers.length > 0) setNumbers(s.emergency_numbers);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [show]);

  if (!show) return null;
  return (
    <div className="mt-12">
      <SiteFooter siteName={siteName} numbers={numbers} footerText={footerText} blurb={blurb} />
    </div>
  );
}
