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
    <div className="mx-auto w-full max-w-7xl px-4 pt-3 sm:pt-4" data-testid="back-bar">
      <button
        type="button"
        onClick={back}
        className="group inline-flex min-h-9 items-center gap-1.5 rounded-full sm:min-h-10 border border-line bg-surface/80 py-1.5 pl-2 pr-4 text-sm font-semibold text-ink-soft backdrop-blur transition hover:border-line-strong hover:text-ink"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-overlay transition group-hover:-translate-x-0.5">
          <IconChevronLeft className="h-4 w-4" />
        </span>
        ফিরে যান
      </button>
    </div>
  );
}
