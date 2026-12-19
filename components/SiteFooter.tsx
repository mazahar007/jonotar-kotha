import Link from 'next/link';
import { DEFAULT_SETTINGS, type EmergencyNumber } from '@/lib/settings';
import { bnNum } from '@/lib/time';
import { IconPhone } from './icons';
import BrandLogo, { BrandName } from './BrandLogo';

const COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: 'সেবাসমূহ',
    links: [
      { label: 'রিপোর্ট করুন', href: '/report' },
      { label: 'সব রিপোর্ট', href: '/reports' },
      { label: 'রোড ও মোড়ের অবস্থা', href: '/roads' },
      { label: 'রক্তদাতা খুঁজুন', href: '/blood' },
      { label: 'স্বাস্থ্য সেবা', href: '/health' },
      { label: 'আজকের বাজারদর', href: '/bazar' },
      { label: 'চাকরির বাজার', href: '/jobs' },
      { label: 'এগ্রো বিজনেস হাব', href: '/agro' },
      { label: 'সোশ্যাল মিডিয়া লাইভ', href: '/social' },
    ],
  },
  {
    title: 'নিরাপত্তা',
    links: [
      { label: 'জরুরি SOS', href: '/sos' },
      { label: 'জরুরি ঘোষণা', href: '/broadcasts' },
      { label: 'ভ্রমণ গাইড', href: '/travel' },
      { label: 'প্রমাণ লকার', href: '/locker' },
    ],
  },
  {
    title: 'সদস্য',
    links: [
      { label: 'আমার ড্যাশবোর্ড', href: '/dashboard' },
      { label: 'লগইন', href: '/signin' },
      { label: 'নিবন্ধন করুন', href: '/register' },
      { label: 'এলাকার জরিপ', href: '/surveys' },
      { label: 'আমার এলাকার মানুষ', href: '/amar-elaka' },
    ],
  },
];

/**
 * Phase 22 — site footer in the zilaseba reference's layout: brand block
 * (logo, blurb, quick-call chips in place of social icons) + three link
 * columns, then a hairline bottom bar.
 */
export default function SiteFooter({ siteName, numbers, footerText }: { siteName: string; numbers: EmergencyNumber[]; footerText?: string }) {
  const line = (footerText || DEFAULT_SETTINGS.footer_text).replace(/\{year\}/g, String(new Date().getFullYear()));
  return (
    <footer className="site-footer section-fullbleed relative overflow-hidden" aria-labelledby="footer-heading">
      <h2 id="footer-heading" className="sr-only">
        ফুটার
      </h2>
      <div className="mx-auto max-w-7xl px-4 pb-8 pt-16 sm:pt-20">
        <div className="xl:grid xl:grid-cols-3 xl:gap-8">
          <div className="space-y-6">
            <Link href="/" className="flex items-center gap-x-2.5">
              <BrandLogo className="h-12 w-12" />
              <BrandName name={siteName} className="text-2xl font-extrabold text-ink" />
            </Link>
            <p className="max-w-xs text-sm leading-7 text-ink-soft">
              ময়মনসিংহের নাগরিক নিরাপত্তা ও সমস্যা রিপোর্টিং প্ল্যাটফর্ম। সমস্যা জানান, রোডের অবস্থা দেখুন,
              জরুরি মুহূর্তে SOS — সব এক জায়গায়।
            </p>
            {/* Emergency numbers — clearly visible but in the footer's quiet style. */}
            <div className="sm:max-w-md" data-testid="footer-emergency">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
                <span className="h-1.5 w-1.5 rounded-full bg-red-500" aria-hidden />
                জরুরি নম্বর — এক ট্যাপে কল
              </p>
              <div className="flex flex-wrap gap-1.5">
                {numbers.slice(0, 3).map((n) => (
                  <a
                    key={n.number}
                    href={`tel:${n.number}`}
                    title={`${n.name} — কল করুন`}
                    aria-label={`${n.name} ${n.number} — কল করুন`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full bg-red-500/10 px-3 text-xs ring-1 ring-inset ring-red-500/25 transition hover:bg-red-500/20"
                  >
                    <IconPhone className="h-3 w-3 text-red-400" />
                    <span className="font-bold text-red-400">{bnNum(n.number)}</span>
                    <span className="text-[11px] text-ink-soft">{n.name}</span>
                  </a>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-14 grid grid-cols-2 gap-8 sm:grid-cols-3 xl:col-span-2 xl:mt-0">
            {COLUMNS.map((col) => (
              <div key={col.title}>
                <h3 className="text-base font-bold text-ink">{col.title}</h3>
                <ul role="list" className="mt-4 space-y-3">
                  {col.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className="text-sm text-ink-soft transition-colors hover:text-ink">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-14 flex flex-col items-center gap-3 border-t border-line pt-8 text-center sm:flex-row sm:justify-between sm:text-left">
          <p className="text-xs text-ink-soft">
            {line}
          </p>
          <p className="text-xs text-ink-soft">
            জরুরি প্রয়োজনে <a href="tel:999" className="font-semibold text-ink hover:text-red-400">৯৯৯</a> নম্বরে কল করুন
          </p>
        </div>
      </div>
    </footer>
  );
}
