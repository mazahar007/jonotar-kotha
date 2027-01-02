import Link from 'next/link';
import { DEFAULT_SETTINGS, type EmergencyNumber } from '@/lib/settings';
import { bnNum } from '@/lib/time';
import { IconPhone, IconVan } from './icons';
import BrandLogo, { BrandName } from './BrandLogo';
import FooterColumns from './FooterColumns';

/**
 * Phase 22 — site footer in the zilaseba reference's layout: brand block
 * (logo, blurb, quick-call chips in place of social icons) + three link
 * columns, then a hairline bottom bar.
 */
export default function SiteFooter({ siteName, numbers, footerText, blurb, short = false }: { siteName: string; numbers: EmergencyNumber[]; footerText?: string; blurb?: string; /** inner pages on phones: just the numbers and the links */ short?: boolean }) {
  const line = (footerText || DEFAULT_SETTINGS.footer_text).replace(/\{year\}/g, String(new Date().getFullYear()));
  return (
    <footer className="site-footer section-fullbleed relative overflow-hidden" aria-labelledby="footer-heading">
      <h2 id="footer-heading" className="sr-only">
        ফুটার
      </h2>
      {/* the river has reached the sea */}
      <svg aria-hidden viewBox="0 0 1200 40" preserveAspectRatio="none" className="absolute inset-x-0 -top-px h-6 w-full sm:h-9">
        <path d="M0 0H1200V14C1100 34 1000 34 900 18S700 0 600 16 400 36 300 20 100 2 0 18Z" style={{ fill: 'var(--shore, var(--bg))' }} />
      </svg>
      <div className="relative mx-auto max-w-7xl px-4 pb-8 pt-12 sm:pt-16">
        <div className="xl:grid xl:grid-cols-3 xl:gap-8">
          <div className="space-y-5">
            <Link href="/" prefetch={false} className="flex items-center gap-x-2.5">
              <BrandLogo className="h-12 w-12" />
              <BrandName name={siteName} className="text-2xl font-extrabold text-ink" />
            </Link>
            <p className={`max-w-md whitespace-pre-line ${short ? 'hidden sm:block' : ''} text-[15px] leading-7 text-ink-soft`} data-testid="footer-blurb">
              {blurb || DEFAULT_SETTINGS.footer_blurb}
            </p>
            {/* Emergency numbers — clearly visible but in the footer's quiet style. */}
            <div className="sm:max-w-md" data-testid="footer-emergency">
              <p className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-ink-soft">
                <span className="h-1.5 w-1.5 rounded-full bg-red-500" aria-hidden />
                জরুরি নম্বর — এক ট্যাপে কল
              </p>
              <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 [&>*]:shrink-0">
                {numbers.slice(0, 3).map((n) => (
                  <a
                    key={n.number}
                    href={`tel:${n.number}`}
                    title={`${n.name} — কল করুন`}
                    aria-label={`${n.name} ${n.number} — কল করুন`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface px-3.5 text-[13px] ring-1 ring-inset ring-red-500/30 transition hover:bg-surface2"
                  >
                    <IconPhone className="h-3 w-3 text-red-400" />
                    <span className="font-bold text-[color:var(--chip-red-tx)]">{bnNum(n.number)}</span>
                    <span className="text-ink-soft">{n.name}</span>
                  </a>
                ))}
              </div>
            </div>
          </div>
          <FooterColumns />
        </div>
        <div className="mt-8 flex flex-col items-center gap-2 border-t border-line pt-6 text-center sm:flex-row sm:justify-between sm:text-left">
          <p className="text-[13px] text-ink-soft">
            {line}
          </p>
          {/* a plain link: next/link would fetch the page ahead of time */}
          <a href="/intro?again=1" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-[13px] font-semibold text-ink hover:text-brand" data-testid="intro-again">
            <IconVan className="h-4 w-4" />
            শুরুর থ্রিডি গাড়িটা আবার দেখুন
          </a>
          <p className="text-[13px] text-ink-soft">
            জরুরি প্রয়োজনে <a href="tel:999" className="font-semibold text-ink hover:text-red-400">৯৯৯</a> নম্বরে কল করুন
          </p>
        </div>
      </div>
    </footer>
  );
}
