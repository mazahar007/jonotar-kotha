/* eslint-disable @next/next/no-img-element */
import Link from '@/components/ui/WarmLink';
import type { HomeSectionConfig } from '@/lib/home-sections';
import SampleSectionHead from './SampleSectionHead';

/**
 * A section the admin added in হোম সেকশন: the usual heading, then the text (a blank line
 * starts a new paragraph), an optional picture on the left or right, and an optional button.
 */
export default function CustomHomeSection({ s }: { s: HomeSectionConfig }) {
  const paras = (s.body ?? '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const hasImg = !!s.image;
  const external = (s.button_link ?? '').startsWith('https://');
  const text = (
    <div className="min-w-0">
      <SampleSectionHead badge={s.badge} title={s.title} gradient={s.gradient} subtext={s.subtext || undefined} size="page" stacked={s.stacked} />
      {paras.length > 0 && (
        <div className="mt-5 space-y-4 text-base leading-relaxed text-ink-soft">
          {paras.map((p, i) => (
            <p key={i} className="whitespace-pre-line">
              {p}
            </p>
          ))}
        </div>
      )}
      {s.button_text && s.button_link && (
        <Link
          href={s.button_link}
          {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          className="btn-gradient mt-7 inline-flex min-h-12 items-center gap-2 rounded-2xl px-6 text-sm font-bold text-white transition hover:-translate-y-0.5 active:scale-[0.98]"
        >
          {s.button_text} <span aria-hidden>→</span>
        </Link>
      )}
    </div>
  );
  if (!hasImg) return <div className="max-w-3xl" data-testid={`custom-section-${s.key}`}>{text}</div>;
  return (
    <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14" data-testid={`custom-section-${s.key}`}>
      <div className={s.image_side === 'left' ? 'lg:order-2' : ''}>{text}</div>
      <div className={s.image_side === 'left' ? 'lg:order-1' : ''}>
        <img src={s.image} alt={[s.title, s.gradient].filter(Boolean).join(' ')} loading="lazy" className="aspect-video w-full rounded-3xl border border-line object-cover shadow-lg" />
      </div>
    </div>
  );
}
