'use client';

import { usePathname, useRouter } from 'next/navigation';
import { IconChevronLeft } from './icons';

/**
 * "← ফিরে যান" shown under the header on every inner page: goes back in the
 * browser history when the visitor came from this site, otherwise home.
 */
export default function BackBar() {
  const router = useRouter();
  const pathname = usePathname();
  if (!pathname || pathname === '/') return null;

  function back() {
    let sameSite = false;
    try {
      sameSite = !!document.referrer && new URL(document.referrer).origin === window.location.origin;
    } catch {
      /* ignore */
    }
    if (sameSite && window.history.length > 1) router.back();
    else router.push('/');
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-3" data-testid="back-bar">
      <button
        type="button"
        onClick={back}
        className="group -ml-1.5 inline-flex min-h-11 items-center gap-1 rounded-full pl-1 pr-3 text-[15px] font-semibold text-ink-soft transition hover:text-ink"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full transition group-hover:-translate-x-0.5">
          <IconChevronLeft className="h-5 w-5" />
        </span>
        ফিরে যান
      </button>
    </div>
  );
}
