import Link from 'next/link';
import type { ReactNode } from 'react';
import { IconChevronRight } from './icons';

/**
 * Shared section header: icon in a colored rounded tile + BIG title +
 * one-line purpose subtitle (+ optional right-side action). Used for
 * every home section and page-top headers so each section's purpose is
 * instantly clear and the visual rhythm stays identical everywhere.
 */
export default function SectionHeader({
  icon,
  tileClassName = 'bg-cream-dark text-ink',
  title,
  subtitle,
  action,
  as = 'h2',
  className = '',
  gradient = false,
}: {
  icon: ReactNode;
  tileClassName?: string;
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
  dark?: boolean;
  as?: 'h1' | 'h2';
  className?: string;
  /** Phase 19 — signature blue→violet→teal gradient title (page-level headings) */
  gradient?: boolean;
}) {
  const Title = as;

  /* Phase 29 — page-level titles (as="h1") use the home page's hero
     language: icon tile, big headline whose last word carries the brand
     gradient, roomy subtext, action on the right on desktop. Long dynamic
     titles (e.g. a report's own title) stay smaller and wrap. */
  if (as === 'h1') {
    const words = title.trim().split(/\s+/);
    const tail = words.pop() ?? '';
    const head = words.join(' ');
    const long = title.length > 34;
    return (
      <div className={`pb-1 pt-2 sm:pb-2 sm:pt-4 lg:pt-8 ${className}`}>
        <div className="flex flex-col gap-4 sm:gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            {/* phones: icon beside a smaller title, so the content starts higher */}
            <div className="flex items-center gap-3 sm:block">
              <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl sm:mb-5 sm:h-12 sm:w-12 ${tileClassName}`}>
                {icon}
              </span>
              <h1
                className={`min-w-0 font-bold tracking-tight text-ink ${
                  long ? 'text-xl leading-[var(--head-lh)] sm:text-4xl' : 'text-[1.75rem] leading-[var(--head-lh)] sm:text-5xl'
                }`}
              >
                {head ? `${head} ` : null}
                <span className="text-gradient">{tail}</span>
              </h1>
            </div>
            {subtitle ? <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-ink-soft sm:mt-4 sm:text-base">{subtitle}</p> : null}
          </div>
          {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex items-start gap-3 ${className}`}>
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${tileClassName}`}
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <Title
          className={`text-[22px] font-bold leading-snug lg:text-2xl ${
            gradient ? 'text-gradient' : 'text-ink'
          }`}
        >
          {title}
        </Title>
        {subtitle ? (
          <p className="mt-0.5 text-sm leading-snug text-ink-soft">
            {subtitle}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

/** "সব দেখুন →" style action link for a SectionHeader's right side. */
export function SectionActionLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-11 shrink-0 items-center gap-0.5 text-sm font-bold text-brand"
    >
      {children}
      <IconChevronRight className="h-4 w-4" />
    </Link>
  );
}
